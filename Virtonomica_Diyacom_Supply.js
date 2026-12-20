// ==UserScript==
// @name        Virtonomica_Diyacom_Supply
// @namespace   Violentmonkey Scripts
// @grant       none
// @version     1.12
// @author      Diyacom
// @description Модификация страницы "Снабжение" (Расчет Ц/К + сортировка)
// @include     http*://*virtonomic*.*/*/main/unit/view/*/supply*
// @include     http*://*virtonomic*.*/*/main/unit/view/*
// @exclude     http*://*virtonomic*.*/*/main/unit/view/*/technology
// @downloadURL https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Supply.js
// @updateURL   https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Supply.js
// ==/UserScript==

(function () {
    'use strict';

    const DEBUG = false;
    const log = (...args) => { if (DEBUG) console.log('[Supply PQ]', ...args); };

    // 1. Функция расчёта Ц/К
    function calcPQ(priceStr, qualityStr) {
        if (!priceStr || !qualityStr) return '';

        let price = priceStr.replace(/\s/g, '').replace(/©/g, '');
        const priceMatch = price.match(/(\d+(?:[.,]\d+)?)/);
        if (!priceMatch) return '';
        price = parseFloat(priceMatch[1].replace(',', '.'));

        let quality = qualityStr.replace(/\s/g, '');
        const qualityMatch = quality.match(/(\d+(?:[.,]\d+)?)/);
        if (!qualityMatch) return '';
        quality = parseFloat(qualityMatch[1].replace(',', '.'));

        if (quality === 0) return '∞';
        return (price / quality).toFixed(2);
    }

    // 2. Универсальная функция добавления колонки
    function addPQColumn(table) {
        const $table = $(table);

        // ЗАЩИТА: проверяем наличие уже добавленной колонки pq-col
        // (надёжнее, чем класс pq-processed, т.к. класс мог остаться с неудачной попытки)
        if ($table.find('th.pq-col').length > 0) {
            log('Колонка уже есть, пропускаем');
            return;
        }

        // === ПОИСК КОЛОНКИ "КАЧЕСТВО" ===
        let $qualityHeader = null;
        let qualityIndex = -1;

        // Способ 1: ищем по нормализованному тексту заголовка
        // "Качество" → "качество", "Кач." → "кач", "Quality" → "quality"
        $table.find('thead > tr > th').each(function (i) {
            const text = $(this).text().toLowerCase().replace(/[\s.]/g, '');
            if (text.includes('кач') || text.includes('quality')) {
                $qualityHeader = $(this);
                qualityIndex = i;
                log('Найден заголовок качества, индекс:', i, 'текст:', $(this).text());
                return false;
            }
        });

        // Способ 2 (резервный): ищем по классу ячеек quality / trans-quality
        if (!$qualityHeader) {
            const $qualityCell = $table.find('tbody > tr').first()
                .find('td.trans-quality, td.quality').first();
            if ($qualityCell.length > 0) {
                qualityIndex = $qualityCell.index();
                $qualityHeader = $table.find('thead > tr > th').eq(qualityIndex);
                log('Найден заголовок по классу ячейки, индекс:', qualityIndex);
            }
        }

        if (!$qualityHeader || qualityIndex < 0) {
            log('Таблица без колонки качества пропущена');
            return;
        }

        // Помечаем таблицу как обработанную (на случай, если в будущем защита по классу понадобится)
        $table.addClass('pq-processed');

        // Вставляем заголовок Ц/К с кнопкой сортировки ПОСЛЕ "Качество"
        $qualityHeader.after(
            '<th class="mob-hide pq-col sorting">' +
            '<button type="button" class="link pq-sort-btn" title="Сортировка по Ц/К (текущая страница)">Ц/К</button>' +
            '</th>'
        );

        // Обрабатываем строки
        $table.find('tbody > tr').each(function () {
            const $row = $(this);
            const $cells = $row.find('td');

            const $qualityCell = $cells.eq(qualityIndex);
            if ($qualityCell.length === 0) return;

            // Ищем цену: trans-total_cost (оборудование), trans-price-total (снабжение-модалка), offer_price (снабжение-основная)
            let priceText = '';
            const $priceCell = $row.find('td.trans-total_cost, td.trans-price-total, td.offer_price').first();
            if ($priceCell.length > 0) {
                priceText = $priceCell.text();
            }

            const qualityText = $qualityCell.text();
            const pq = calcPQ(priceText, qualityText);

            const $td = $('<td class="mob-hide text-middle pq-col"></td>')
                .text(pq)
                .css('color', 'blue')
                .attr('data-pq-value', pq === '∞' ? '999999999' : pq);

            // Фон для модалки оборудования
            if ($row.find('.trans-total_cost').length > 0) {
                $td.css('background-color', '#e4fffe');
            }

            $qualityCell.after($td);
        });

        log('Колонка Ц/К добавлена');
    }

    // 3. Клиентская сортировка
    function sortTableByPQ($table) {
        const $pqHeader = $table.find('th.pq-col');
        if ($pqHeader.length === 0) return;

        const isAsc = !$pqHeader.hasClass('sorting_asc');

        $table.find('thead th').removeClass('sorting_asc sorting_desc');
        $pqHeader.addClass(isAsc ? 'sorting_asc' : 'sorting_desc');

        const $tbody = $table.find('tbody');
        const $rows = $tbody.find('tr').get();

        $rows.sort(function (a, b) {
            let valA = parseFloat($(a).find('td.pq-col').attr('data-pq-value'));
            let valB = parseFloat($(b).find('td.pq-col').attr('data-pq-value'));
            if (isNaN(valA)) valA = Infinity;
            if (isNaN(valB)) valB = Infinity;
            return isAsc ? valA - valB : valB - valA;
        });

        $.each($rows, function (idx, row) {
            $tbody.append(row);
        });

        // Восстановление чередования строк
        $tbody.find('tr').removeClass('off-str-0 off-str-1').each(function (i) {
            $(this).addClass('off-str-' + (i % 2));
        });
    }

    // 4. Инициализация
    $(function () {
        log('Скрипт запущен');

        // Глобальный обработчик сортировки
        $(document).on('click', '.pq-sort-btn', function (e) {
            e.preventDefault();
            e.stopPropagation();
            sortTableByPQ($(this).closest('table'));
        });

        // Универсальный наблюдатель за добавлением таблиц
        const processNewTables = (mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    const $node = $(node);
                    const $tables = $node.is('table')
                        ? $node
                        : $node.find('table').addBack('table');
                    $tables.each((i, tbl) => {
                        if ($(tbl).find('thead').length > 0 && $(tbl).find('tbody').length > 0) {
                            addPQColumn(tbl);
                        }
                    });
                }
            }
        };

        // Наблюдатели за ключевыми контейнерами
        const containers = [
            'div#mainContent',
            '#offer-list',
            '#materials-offer-list',
            'div.modal'
        ];

        containers.forEach(sel => {
            const el = document.querySelector(sel);
            if (el) {
                const obs = new MutationObserver(processNewTables);
                obs.observe(el, { childList: true, subtree: true });
                log('Наблюдатель установлен за', sel);
            }
        });

        // Первичная обработка существующих таблиц (с повторными попытками)
        const tryProcessExisting = (attempt = 1) => {
            let found = 0;
            $('table').each((i, tbl) => {
                if ($(tbl).find('thead').length > 0 && $(tbl).find('tbody').length > 0) {
                    addPQColumn(tbl);
                    found++;
                }
            });
            log(`Попытка ${attempt}: обработано таблиц: ${found}`);

            if (found === 0 && attempt < 5) {
                setTimeout(() => tryProcessExisting(attempt + 1), 500);
            }
        };

        setTimeout(() => tryProcessExisting(), 300);
    });
})();