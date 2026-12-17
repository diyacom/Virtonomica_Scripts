// ==UserScript==
// @name        Diyacom_Common
// @namespace   Violentmonkey Scripts
// @include     http*://*virtonomic*.*/*/main/*
// @grant       none
// @version     1.0
// @author      -
// @description 27.07.2020, 19:04:54
// @downloadURL https://github.com/diyacom/Virtonomica_Scripts/blob/main/Diyacom_Common.js
// @updateURL https://github.com/diyacom/Virtonomica_Scripts/blob/main/Diyacom_Common.js
// ==/UserScript==

//  $(window).load(function(){
    $(document).ready(function() 
    {
        var wrapper = $("#wrapper");
        wrapper.width('75%');
        $("#wrapper > div.metro_header").width('99%'); // Ширина заголовка
    })

//   document.body.innerHTML = document.body.innerHTML.replace(' 000', 'K');
