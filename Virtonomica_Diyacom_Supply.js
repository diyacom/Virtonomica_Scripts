// ==UserScript==
// @name        Virtonomica_Diyacom_Supply
// @namespace   Violentmonkey Scripts
// @grant       none
// @version     1.10
// @author      Diyacom
// @description Модификация страницы "Снабжение" (Расчет Ц/К)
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

    // 2. Универсальная функция добавления колонки
    // Теперь ищет колонку "Качество" по тексту заголовка и вставляет Ц/К ПЕРЕД ней
    function addPQColumn(table) {
        const $table = $(table);

        // Защита от повторной обработки
        if ($table.hasClass('pq-processed')) return;
        $table.addClass('pq-processed');

        // Ищем заголовок "Качество" - универсально для любой таблицы
        let $qualityHeader = null;
        let qualityIndex = -1;
        $table.find('thead > tr > th').each(function (i) {
            const text = $(this).text().trim().toLowerCase();
            if (text === 'качество' || text === 'quality') {
                $qualityHeader = $(this);
                qualityIndex = i;
                return false; // break
            }
        });

        // Если заголовок "Качество" не найден - пропускаем таблицу
        if (!$qualityHeader || qualityIndex < 0) {
            log('Таблица без колонки "Качество" пропущена');
            return;
        }

        // Вставляем заголовок Ц/К ПОСЛЕ "Качество"
        $qualityHeader.after('<th class="mob-hide pq-col" >Ц/К</th>');

        // Обрабатываем строки
        $table.find('tbody > tr').each(function () {
            const $row = $(this);
            const $cells = $row.find('td');

            // Берём ячейку качества по найденному индексу
            const $qualityCell = $cells.eq(qualityIndex);
            if ($qualityCell.length === 0) return;

            // Цена - в ячейке перед качеством (может быть не соседней из-за доп. колонок)
            // Ищем ячейку с ценой: ищем td с классами trans-total_cost, trans-price-total, offer_price
            let priceText = '';
            const $priceCell = $row.find('td.trans-total_cost, td.trans-price-total, td.offer_price').first();
            if ($priceCell.length > 0) {
                priceText = $priceCell.text();
            }

            const qualityText = $qualityCell.text();
            const pq = calcPQ(priceText, qualityText);

            const $td = $('<td class="mob-hide text-middle pq-col"></td>')
                .text(pq)
                .css('color', 'blue');

            // Фон для модалки (определяем по наличию trans-total_cost)
            if ($row.find('.trans-total_cost').length > 0) {
                $td.css('background-color', '#e4fffe');
            }

            // Вставляем ПОСЛЕ ячейкой качества
            $qualityCell.after($td);
        });
    }

    // 3. Инициализация
    $(function () {
        log('Скрипт запущен');

        // === Наблюдатель за основным контентом ===
        const mainObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    const $node = $(node);
                    // Ищем таблицы внутри добавленного узла
                    const $tables = $node.find('table').addBack('table');
                    $tables.each((i, tbl) => {
                        // Обрабатываем только таблицы с thead и tbody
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

        // === Наблюдатель за модалкой оборудования (offer-list) ===
        // Таблица в #offer-list перезагружается через AJAX при фильтрации/пагинации/сортировке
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
            log('Наблюдатель за #offer-list установлен');
        }

        // === Наблюдатель за всеми модалками (универсально) ===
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

        // Наблюдаем за body на предмет появления модалок
        modalObserver.observe(document.body, { childList: true, subtree: true });

        // === Первичная обработка уже существующих таблиц ===
        setTimeout(() => {
            $('table').each((i, tbl) => {
                if ($(tbl).find('thead').length > 0 && $(tbl).find('tbody').length > 0) {
                    addPQColumn(tbl);
                }
            });
        }, 500);
    });
})();