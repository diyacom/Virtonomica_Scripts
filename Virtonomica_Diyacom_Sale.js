// ==UserScript==
// @name        Virtonomica:Diyacom_Sale
// @namespace   Violentmonkey Scripts
// @include     http*://virtonomic*.*/*/main/unit/view/*/sale*
// @include     http*://virtonomic*.*/*/main/geo/citylist/*
// @grant       none
// @version     1.1
// @author      -
// @description Модификация страницы "Сбыт"
// @downloadURL https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Sale.js
// @updateURL   https://raw.githubusercontent.com/diyacom/Virtonomica_Scripts/main/Virtonomica_Diyacom_Sale.js
// ==/UserScript==

//    alert('FFF');
  function ENVD_Save(){
//        console.log('ENVD_Save');
        $.ajax({
          url: "https://virtonomica.ru/api/vera/main/geo/region/envd?format=json&region_id=331858", // строка, содержащая URL адрес, на который отправляется запрос
          success: function(data){
//          console.log(data.data);
            window.localStorage.setItem('ENVD', JSON.stringify(data.data));
	  	      var EN = JSON.parse(window.localStorage.getItem('ENVD'));
            for (var key in EN) {
              console.log(EN[key].product_name)
            }
//            EN.each(function(id){
//              console.log(EN[id]);
//              console.log(id);
//            })
          },
          statusCode: {
            200: function () { // выполнить функцию если код ответа HTTP 200
              console.log( "Ok" );
            }
          }
        })
  }
  function SetPrice(inp){
    var sel = '#Price_'+inp;
//    alert(sel);
    $(sel).val(333);
//    console.log($(sel));
  };

  var ENVD = JSON.parse(window.localStorage.getItem('ENVD'));
  if (ENVD == null) {
    ENVD_Save();
  }

//  Выполняем скрипт после прогрузки страницы
  $(document).ready(function() {

    var script = document.createElement("script");
//script.textContent = SetPrice.toString();
//document.documentElement.appendChild(script);

//    Подправляем ширину колонки
    $('div.edit_field_price > input').css('width', '35%');

//  Получаем селектор на карточку продукта
    var cards = $('#main-tab > div > div > div.sales-cards');
//  С каждой карточкой выполнем...

    cards.each(function(id){
//      Получаем id продукта и помечаем карточку для удобства редактирования в дальнейшем
      var product_id = $('form > input[name="product_id"]', this).val();
//      console.log(product_id);
//      console.log($(this));
      $(this).attr('id', 'Card_'+product_id);

      var Price_Edit = $('div > div > form > div.col-sm-3.text-left > div > input', this);
      Price_Edit.attr('id', 'Price_'+product_id);
      Price_Edit.css('width','60%');

// На фабриках и складах различные колонки сбыта
//      var ss = $('div.table-responsive > table > tbody > tr:nth-child(3) > td:nth-child(2)', this)//.text();
      var ss = $('div.table-responsive > table > tbody > tr:nth-child(3) > td:last-child', this)//.text();

      ss = /(\d+\.*\d*)/.exec(ss.text().replace(/\s/g, ''));
//      console.log(ss);
      if ( ss != null ) { ss = Number(ss[1])+0.01};


//      var btn_ss = `<div id="SS_${product_id}"> <button class="btn btn-circle btn-success btn-xs">	cc	</button> </div>`;
      var btn_ss = `<button id="SS_${product_id}"  class="btn btn-circle btn-success btn-xs">	cc	</button>`;
//      btn_ss.onclick = function(){Price_Edit.val(ss)};

      Price_Edit.parent().before(btn_ss);
      $(`#SS_${product_id}`).css('margin-right','5px');
      if ( ss != null ) {
//        console.log(`HHHHHHHHHHH_{product_id}`);
        $(`#SS_${product_id}`).click(function(){Price_Edit.val(ss)});
      }

//      console.log(ENVD[product_id]);
      if (ENVD[product_id] != undefined) {
        var ENVD_Val = Number(ENVD[product_id]['tax']);
      }
      if (ENVD[product_id] == undefined) { console.log('ENVD['+product_id+']'); }
//        return 0
      var btn_e = `<div id="E_${product_id}" class="btn btn-circle btn-success btn-xs">	+E(${ENVD_Val})	</div>`;
      Price_Edit.parent().before(btn_e);
      if ( ss != null ) {
        ss = Number(ss);
        console.log(Price_Edit);
//        var ep = 0.01+ss/100*ENVD_Val+ss;
//        var ep = ss + ENVD_Val;
        console.log(product_id);
//        Price_Edit.val(333);
        $(`#E_${product_id}`).click(function()   { Price_Edit.val(ss + ss / 100 * ENVD_Val)  });
      } // else{console.log('ss false', ss)}

    });


//  $(window).ready(function(){
//    var envd_s = $('#envd > table');
    var price_s = $('#main-tab > div > div > div.sales-cards > div > div > form > div.col-sm-3.text-left > div > input');

//    price_s.append($(':button.btn-success'));
//    price_s.add(':button.btn btn-circle btn-success btn-xs');
//    price_s.append('<button class="btn">	+11%	</button>');
//    price_s.after('<button class="btn btn-circle btn-success btn-xs">	+11%	</button>');
  })
// ==UserScript==
// @name        New script
// @namespace   Violentmonkey Scripts
// @match       *://example.org/*
// @grant       none
// @version     1.0
// @author      -
// @description 12.12.2024, 20:36:22
// ==/UserScript==
