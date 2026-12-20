// ==UserScript==
// @name        Virtonomica:Diyacom_Sale
// @namespace   Violentmonkey Scripts
// @grant       none
// @version     1.2
// @author      Diyacom
// @description Модификация страницы "Сбыт" (расчёт цены с учётом себестоимости и ЕНВД)
// @match       *://*virtonomic*.*/*/main/unit/view/*/sale*
// @match       *://*virtonomic*.*/*/main/geo/citylist/*
// @downloadURL https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Sale.js
// @updateURL   https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Sale.js
// ==/UserScript==

(function () {
    'use strict';

    // === Настройки ===
    const DEBUG = false;
    const log = (...args) => { if (DEBUG) console.log('[Sale]', ...args); };

    const STORAGE_KEY = 'ENVD';
    const PRICE_INPUT_WIDTH = '60%';
    const MIN_PRICE_MARKUP = 0.01; // минимальная наценка, чтобы цена не была равна себестоимости

    // === Утилиты ===

    // Извлекаем region_id из URL страницы или из DOM
    function getRegionId() {
        // Вариант 1: из URL (например, /vera/main/...)
        const match = location.pathname.match(/^\/([^/]+)\//);
        if (match) return match[1]; // 'vera', 'alpha', etc.
        // Вариант 2: хардкод как fallback (заменить на актуальный)
        return 'vera';
    }

    // Парсим число из строки (убираем пробелы, поддерживаем точку и запятую)
    function parseNumber(str) {
        if (!str) return null;
        const cleaned = String(str).replace(/\s/g, '').replace(',', '.');
        const match = cleaned.match(/(\d+(?:\.\d+)?)/);
        return match ? parseFloat(match[1]) : null;
    }

    // === Работа с ЕНВД ===

    function loadENVDFromStorage() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            log('Ошибка чтения ENVD из localStorage:', e);
            return null;
        }
    }

    function saveENVDToStorage(data) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (e) {
            log('Ошибка сохранения ENVD:', e);
        }
    }

    // Загружаем ЕНВД с сервера. Возвращает Promise.
    function fetchENVD() {
        const regionId = getRegionId();
        const url = `https://virtonomica.ru/api/${regionId}/main/geo/region/envd?format=json&region_id=331858`;
        // ⚠️ region_id=331858 — хардкод. Нужно сделать динамическим!

        return $.ajax({ url, dataType: 'json' })
            .then(response => {
                if (response && response.data) {
                    saveENVDToStorage(response.data);
                    log('ЕНВД загружено, продуктов:', Object.keys(response.data).length);
                    return response.data;
                }
                throw new Error('Неверный формат ответа');
            });
    }

    // === Основная логика ===

    function processCards(ENVD) {
        const $cards = $('#main-tab > div > div > div.sales-cards');
        if ($cards.length === 0) {
            log('Карточки продаж не найдены');
            return;
        }

        // Подправляем ширину всех инпутов цен
        $('div.edit_field_price > input').css('width', PRICE_INPUT_WIDTH);

        $cards.each(function () {
            const $card = $(this);
            const product_id = $card.find('form > input[name="product_id"]').val();
            if (!product_id) return;

            $card.attr('id', `Card_${product_id}`);

            // Инпут цены
            const $priceInput = $card.find('div > div > form > div.col-sm-3.text-left > div > input');
            $priceInput.attr('id', `Price_${product_id}`).css('width', PRICE_INPUT_WIDTH);

            // Себестоимость (в последней ячейке 3-й строки таблицы)
            const $lastCell = $card.find('div.table-responsive > table > tbody > tr:nth-child(3) > td:last-child');
            const costPrice = parseNumber($lastCell.text());

            // Кнопка "Себестоимость + копейка"
            if (costPrice !== null) {
                const targetPrice = costPrice + MIN_PRICE_MARKUP;
                const $btnCost = $('<button class="btn btn-circle btn-success btn-xs" title="Цена = себестоимость + 0.01">cc</button>')
                    .css('margin-right', '5px')
                    .on('click', () => $priceInput.val(targetPrice));
                $priceInput.parent().before($btnCost);
            }

            // Кнопка "+ЕНВД%"
            const envdEntry = ENVD && ENVD[product_id];
            const envdTax = envdEntry ? parseFloat(envdEntry.tax) : 0;

            if (costPrice !== null && envdTax > 0) {
                const priceWithTax = costPrice + (costPrice / 100) * envdTax;
                const $btnEnvd = $(`<button class="btn btn-circle btn-success btn-xs" title="+${envdTax}% ЕНВД">+E(${envdTax})</button>`)
                    .css('margin-right', '5px')
                    .on('click', () => $priceInput.val(priceWithTax));
                $priceInput.parent().before($btnEnvd);
            } else if (!envdEntry) {
                log(`Продукт ${product_id} отсутствует в данных ЕНВД`);
            }
        });
    }

    // === Точка входа ===

    $(function () {
        log('Скрипт запущен');

        let ENVD = loadENVDFromStorage();

        const run = () => processCards(ENVD);

        if (ENVD) {
            // Данные уже есть — сразу обрабатываем
            run();
        } else {
            // Загружаем данные, потом обрабатываем
            fetchENVD()
                .then(data => {
                    ENVD = data;
                    run();
                })
                .catch(err => {
                    console.error('[Sale] Не удалось загрузить ЕНВД:', err);
                    // Всё равно пробуем обработать карточки — без кнопок +E
                    run();
                });
        }
    });

})();