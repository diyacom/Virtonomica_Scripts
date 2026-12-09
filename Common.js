// ==UserScript==
// @name        Diyacom_Common
// @namespace   Violentmonkey Scripts
// @include     http*://*virtonomic*.*/*/main/*
// @grant       none
// @version     1.0
// @author      -
// @description 27.07.2020, 19:04:54
// @downloadURL https://github.com/diyacom/Virtonomica_Scripts/blob/main/Common.js
// @updateURL https://github.com/diyacom/Virtonomica_Scripts/blob/main/Common.js
// ==/UserScript==

//  $(window).load(function(){
    $(document).ready(function() {
//	    $('body').attr('class','');//убираем фон по бокам
      var wrapper = $("#wrapper");
//      console.log(wrapper);
      wrapper.width('75%');
      $("#wrapper > div.metro_header").width('99%'); // Ширина заголовка

//      document.body.innerHTML = document.body.innerHTML.replace(/000 000/g, 'M');

/*
      rep_txt = $('div')

      rep_txt.each(function(id){
//        console.log(this.innerHTML.replace('000','K'));
        this.innerHTML.replace('000','K')
      })
      console.log(rep_txt);
 */
//      rep_txt.innerHTML.replace('000','K');
//      $('div').text().replace('000','K');
//      document.replace('000','K');
//  console.log($('div.row > div.col-sm-12 > div'));
//  $('button').on('click', function(){
//  $('div.row > div.col-sm-12 > div').on('change', 'div.modal-content', function(){
/*    $("body").bind("DOMSubtreeModified", function() {

    // добавился или удалился элемент
    });
*/
  })

//   document.body.innerHTML = document.body.innerHTML.replace(' 000', 'K');
