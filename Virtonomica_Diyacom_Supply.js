// ==UserScript==
// @name        Virtonomica_Diyacom_Supply
// @namespace   Violentmonkey Scripts
// @grant       none
// @version     1.11
// @author      Diyacom
// @description Модификация страницы "Снабжение" (Расчет Ц/К + сортировка)
// @include     http*://*virtonomic*.*/*/main/unit/view/*/supply*
// @include     http*://*virtonomic*.*/*/main/unit/view/*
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

    // 2. Универсальная функция добавления колонки с кнопкой сортировки
    function addPQColumn(table) {
        const $table = $(table);

        // Защита от повторной обработки
        if ($table.hasClass('pq-processed')) return;
        $table.addClass('pq-processed');

        // Ищем заголовок "Качество"
        let $qualityHeader = null;
        let qualityIndex = -1;
        $table.find('thead > tr > th').each(function (i) {
            const text = $(this).text().trim().toLowerCase();
            if (text === 'качество' || text === 'quality') {
                $qualityHeader = $(this);
                qualityIndex = i;
                return false;
            }
        });

        if (!$qualityHeader || qualityIndex < 0) {
            log('Таблица без колонки "Качество" пропущена');
            return;
        }

        // Вставляем заголовок Ц/К с кнопкой сортировки (стилистика как у остальных)
        $qualityHeader.after(
            '<th class="mob-hide pq-col sorting">' +
            '<button type="button" class="link pq-sort-btn" title="Сортировка по Ц/К (только текущая страница)">Ц/К</button>' +
            '</th>'
        );

        // Обрабатываем строки
        $table.find('tbody > tr').each(function () {
            const $row = $(this);
            const $cells = $row.find('td');

            const $qualityCell = $cells.eq(qualityIndex);
            if ($qualityCell.length === 0) return;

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
                .attr('data-pq-value', pq === '∞' ? '999999999' : pq); // для сортировки

            if ($row.find('.trans-total_cost').length > 0) {
                $td.css('background-color', '#e4fffe');
            }

            $qualityCell.after($td);
        });
    }

    // 3. Клиентская сортировка таблицы по колонке Ц/К
    function sortTableByPQ($table) {
        const $pqHeader = $table.find('th.pq-col');
        if ($pqHeader.length === 0) return;

        // Определяем текущее направление (по умолчанию — ASC при первом клике)
        const isAsc = !$pqHeader.hasClass('sorting_asc');

        // Сбрасываем классы сортировки у всех заголовков этой таблицы
        $table.find('thead th').removeClass('sorting_asc sorting_desc');
        $pqHeader.addClass(isAsc ? 'sorting_asc' : 'sorting_desc');

        const $tbody = $table.find('tbody');
        const $rows = $tbody.find('tr').get();

        $rows.sort(function (a, b) {
            // Берём числовое значение из data-атрибута (надёжнее, чем парсить текст)
            let valA = parseFloat($(a).find('td.pq-col').attr('data-pq-value'));
            let valB = parseFloat($(b).find('td.pq-col').attr('data-pq-value'));

            // Если значения не удалось получить — в конец
            if (isNaN(valA)) valA = Infinity;
            if (isNaN(valB)) valB = Infinity;

            return isAsc ? valA - valB : valB - valA;
        });

        // Перестраиваем DOM
        $.each($rows, function (idx, row) {
            $tbody.append(row);
        });

        // Чередование фона строк (если используется на сайте)
        $tbody.find('tr').removeClass('off-str-0 off-str-1').each(function (i) {
            $(this).addClass('off-str-' + (i % 2));
        });

        log('Сортировка Ц/К:', isAsc ? 'ASC' : 'DESC');
    }

    // 4. Инициализация
    $(function () {
        log('Скрипт запущен');

        // === Глобальный обработчик клика по кнопке сортировки Ц/К ===
        // Делегируем на document, чтобы работало для любых таблиц (включая AJAX-подгруженные)
        $(document).on('click', '.pq-sort-btn', function (e) {
            e.preventDefault();
            e.stopPropagation();
            const $table = $(this).closest('table');
            sortTableByPQ($table);
        });

        // === Наблюдатель за основным контентом ===
        const mainObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    const $node = $(node);
                    const $tables = $node.find('table').addBack('table');
                    $tables.each((i, tbl) => {
                        if ($(tbl).find('thead').length > 0 && $(tbl).find('tbody').length > 0) {
                            addPQColumn(tbl);
                        }
                    });
                }
            }
        });

        const mainContent = document.querySelector('div#mainContent');
        if (mainContent) {
            mainObserver.observe(mainContent, { childList: true, subtree: true });
        }

        // === Наблюдатель за модалкой оборудования ===
        const offerListObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    const $node = $(node);
                    const $tables = $node.find('table').addBack('table');
                    $tables.each((i, tbl) => {
                        if ($(tbl).find('thead').length > 0 && $(tbl).find('tbody').length > 0) {
                            addPQColumn(tbl);
                        }
                    });
                }
            }
        });

        const offerList = document.querySelector('#offer-list');
        if (offerList) {
            offerListObserver.observe(offerList, { childList: true, subtree: true });
        }

        // === Наблюдатель за модалкой снабжения (materials-offer-list) ===
        const materialsObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    const $node = $(node);
                    const $tables = $node.find('table').addBack('table');
                    $tables.each((i, tbl) => {
                        if ($(tbl).find('thead').length > 0 && $(tbl).find('tbody').length > 0) {
                            addPQColumn(tbl);
                        }
                    });
                }
            }
        });

        const materialsList = document.querySelector('#materials-offer-list');
        if (materialsList) {
            materialsObserver.observe(materialsList, { childList: true, subtree: true });
        }

        // === Наблюдатель за body (универсальный для модалок) ===
        const modalObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    const $node = $(node);
                    const $tables = $node.find('table').addBack('table');
                    $tables.each((i, tbl) => {
                        if ($(tbl).find('thead').length > 0 && $(tbl).find('tbody').length > 0) {
                            addPQColumn(tbl);
                        }
                    });
                }
            }
        });
        modalObserver.observe(document.body, { childList: true, subtree: true });

        // === Первичная обработка существующих таблиц ===
        setTimeout(() => {
            $('table').each((i, tbl) => {
                if ($(tbl).find('thead').length > 0 && $(tbl).find('tbody').length > 0) {
                    addPQColumn(tbl);
                }
            });
        }, 500);
    });
})();