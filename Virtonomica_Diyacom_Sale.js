// ==UserScript==
// @name        Virtonomica:Diyacom_Sale
// @namespace   Violentmonkey Scripts
// @include     http*://virtonomic*.*/*/main/unit/view/*/sale*
// @include     http*://virtonomic*.*/*/main/geo/citylist/*
// @grant       none
// @version     1.3
// @author      Diyacom
// @description Модификация страницы "Сбыт" (расчёт цены с учётом себестоимости и ЕНВД)
// @downloadURL https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Sale.js
// @updateURL   https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Sale.js
// ==/UserScript==

(function () {
    'use strict';

    const DEBUG = false;
    const log = (...args) => { if (DEBUG) console.log('[Sale]', ...args); };

    const STORAGE_KEY = 'ENVD';
    const PRICE_INPUT_WIDTH = '60%';
    const MIN_PRICE_MARKUP = 0.01;

    // === Извлечение region_id из страницы ===
    function getRegionId() {
        // Ищем в заголовке страницы (там указан город и регион предприятия)
        const $title = $('.headern .content .title, .title').first();
        const titleHtml = $title.length ? $title.html() : document.body.innerHTML;

        // Сначала ищем citylist (регион/область/край)
        let match = titleHtml.match(/citylist\/(\d+)/);
        if (match) {
            log('Region ID (citylist):', match[1]);
            return match[1];
        }

        // Затем regionlist (страна)
        match = titleHtml.match(/regionlist\/(\d+)/);
        if (match) {
            log('Region ID (regionlist):', match[1]);
            return match[1];
        }

        log('Region ID не найден');
        return null;
    }

    // === Извлечение realm (vera, alpha, beta) из URL ===
    function getRealm() {
        return location.pathname.split('/')[1] || 'vera';
    }

    // === Парсинг числа ===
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
            log('Ошибка чтения ENVD:', e);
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

    function fetchENVD(regionId) {
        const realm = getRealm();
        const url = `https://virtonomica.ru/api/${realm}/main/geo/region/envd?format=json&region_id=${regionId}`;
        log('Загрузка ЕНВД:', url);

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

        $('div.edit_field_price > input').css('width', PRICE_INPUT_WIDTH);

        $cards.each(function () {
            const $card = $(this);
            const product_id = $card.find('form > input[name="product_id"]').val();
            if (!product_id) return;

            $card.attr('id', `Card_${product_id}`);

            const $priceInput = $card.find('div > div > form > div.col-sm-3.text-left > div > input');
            $priceInput.attr('id', `Price_${product_id}`).css('width', PRICE_INPUT_WIDTH);

            // Себестоимость (в последней ячейке 3-й строки таблицы)
            const $lastCell = $card.find('div.table-responsive > table > tbody > tr:nth-child(3) > td:last-child');
            const costPrice = parseNumber($lastCell.text());

            // Кнопка "cc" (себестоимость + копейка)
            if (costPrice !== null) {
                const targetPrice = costPrice + MIN_PRICE_MARKUP;
                const $btnCost = $('<button type="button" class="btn btn-circle btn-success btn-xs" title="Цена = себестоимость + 0.01">cc</button>')
                    .css('margin-right', '5px')
                    .on('click', function (e) {
                        e.preventDefault();
                        e.stopPropagation();
                        // Просто устанавливаем значение — БЕЗ submit и БЕЗ trigger('change')
                        $priceInput.val(targetPrice);
                    });
                $priceInput.parent().before($btnCost);
            }

            // Кнопка "+ЕНВД%"
            const envdEntry = ENVD && ENVD[product_id];
            const envdTax = envdEntry ? parseFloat(envdEntry.tax) : 0;

            if (costPrice !== null && envdTax > 0) {
                const priceWithTax = costPrice + (costPrice / 100) * envdTax;
                const $btnEnvd = $(`<button type="button" class="btn btn-circle btn-success btn-xs" title="+${envdTax}% ЕНВД">+E(${envdTax})</button>`)
                    .css('margin-right', '5px')
                    .on('click', function (e) {
                        e.preventDefault();
                        e.stopPropagation();
                        // Просто устанавливаем значение — сохранение только по кнопке "Сохранить"
                        $priceInput.val(priceWithTax);
                    });
                $priceInput.parent().before($btnEnvd);
            } else if (!envdEntry) {
                log(`Продукт ${product_id} отсутствует в данных ЕНВД`);
            }
        });
    }

    // === Точка входа ===
    $(function () {
        log('Скрипт запущен');

        const regionId = getRegionId();
        if (!regionId) {
            console.warn('[Sale] Не удалось определить region_id. Кнопки +E не будут работать.');
        }

        let ENVD = loadENVDFromStorage();
        const run = () => processCards(ENVD);

        if (regionId && !ENVD) {
            // Загружаем ЕНВД с сервера, потом обрабатываем карточки
            fetchENVD(regionId)
                .then(data => {
                    ENVD = data;
                    run();
                })
                .catch(err => {
                    console.error('[Sale] Не удалось загрузить ЕНВД:', err);
                    run();
                });
        } else {
            // Данные уже есть в localStorage или region_id не найден
            run();
        }
    });

})();