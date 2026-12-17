// ==UserScript==
// @name        Virtonomica_Diyacom_Supply
// @namespace   Violentmonkey Scripts
// @grant       none
// @version     1.9
// @author      Diyacom
// @description Модификация страницы "Снабжение" (Расчет Ц/К)
// @include     http*://*virtonomic*.*/*/main/unit/view/*/supply*
// @downloadURL https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Supply.js
// @updateURL   https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Supply.js
// ==/UserScript==

(function() {
    'use strict';

    // Флаг для отладки (поставить true, если нужны логи в консоли)
    const DEBUG = false; 
    const log = (...args) => { if (DEBUG) console.log('[Supply PQ]', ...args); };

    // 1. Парсинг данных из URL
    const href = location.href;
    const id_shop_match = href.match(/\/view\/(\d+)\//);
    if (!id_shop_match) return; // Если это не страница магазина, выходим
    const id_shop = id_shop_match[1];
    
    // Получаем realm из пути (например, /vera/main/... -> vera)
    const realm = location.pathname.split('/')[1]; 

    // 2. Функция расчета Цены / Качества
    function calcPQ(priceStr, qualityStr) {
        if (!priceStr || !qualityStr) return '';

        // Чистим и парсим цену
        let price = priceStr.replace(/\s/g, '');
        const priceMatch = price.match(/(\d+(?:[.,]\d+)?)/);
        if (!priceMatch) return '';
        price = parseFloat(priceMatch[1].replace(',', '.'));

        // Чистим и парсим качество (теперь поддерживает и целые числа)
        let quality = qualityStr.replace(/\s/g, '');
        const qualityMatch = quality.match(/(\d+(?:[.,]\d+)?)/);
        if (!qualityMatch) return '';
        quality = parseFloat(qualityMatch[1].replace(',', '.'));

        if (quality === 0) return '∞'; // Защита от деления на ноль

        return (price / quality).toFixed(2);
    }

    // 3. Основная функция добавления колонки в таблицу
    function addPQColumn(tableSelector) {
        const $table = $(tableSelector);
        
        // ЗАЩИТА: Если колонка уже добавлена, не делаем это повторно
        if ($table.hasClass('pq-processed')) return;
        $table.addClass('pq-processed');

        // Добавляем заголовок
        $table.find('thead > tr > th').eq(3).after('<th class="mob-hide">Ц/К</th>');

        // Добавляем значения в строки
        $table.find('tbody > tr').each(function() {
            const $row = $(this);
            // Адаптация под разные классы цен (в модалке и в основной таблице они могут отличаться)
            const priceText = $row.find('td.offer_price, td.money.trans-price-total').first().text();
            const qualityText = $row.find('td.quality, td.money.trans-quality').first().text();
            
            const pq = calcPQ(priceText, qualityText);
            
            const $td = $('<td class="mob-hide text-middle"></td>')
                .text(pq)
                .css('color', 'blue');
                
            // В модалке может быть специфичный фон
            if ($row.find('.trans-price-total').length > 0) {
                $td.css('background-color', '#e4fffe');
            }

            // Вставляем после 4-й колонки (индекс 3)
            $row.find('td').eq(3).after($td);
        });
    }

    // 4. Инициализация и наблюдатели
    $(function() { // Аналог document.ready
        
        // Обработка основной таблицы при загрузке
        const initMainTable = () => {
            const $mainTable = $('div#mainContent div.table-responsive table');
            if ($mainTable.length) addPQColumn($mainTable);
        };
        
        initMainTable();

        // Наблюдатель за основным контентом (AJAX подгрузка таблиц)
        const mainObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType === 1) { // Element node
                        const $table = $(node).find('div.table-responsive table').addBack('table');
                        if ($table.length) {
                            $table.each((i, tbl) => addPQColumn(tbl));
                        }
                    }
                }
            }
        });
        
        const mainContent = document.querySelector('div#mainContent');
        if (mainContent) {
            mainObserver.observe(mainContent, { childList: true, subtree: true });
        }

        // Наблюдатель за модальным окном (Список офферов)
        const modalObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                if (mutation.addedNodes.length > 0) {
                    const $modalTable = $('#materials-offer-list > div > table');
                    if ($modalTable.length) {
                        addPQColumn($modalTable);
                    }
                }
            }
        });
        
        const modalTarget = document.querySelector('div.modal');
        if (modalTarget) {
            modalObserver.observe(modalTarget, { childList: true, subtree: true });
        }
    });
})();