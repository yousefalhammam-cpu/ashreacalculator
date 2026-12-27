/* A lighter mobile presentation; the same calculation engine and saved project remain in use. */
(function(){
  'use strict';
  function init(){
    var shell=document.querySelector('.desktop-shell'), topbar=document.querySelector('.desktop-topbar');
    var nav=document.getElementById('app-mobile-nav'), brand=document.querySelector('.app-mobile-brand');
    var room=document.querySelector('#p-calc .room-card');
    if(!shell||!topbar||!nav||!brand||!room||document.getElementById('mobile-lite-header')) return;
    var media=window.matchMedia('(max-width: 819px)');
    function el(tag,id,cls){var e=document.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;return e;}
    function button(id,cls){var e=el('button',id,cls);e.type='button';return e;}
    function setText(e,s){if(e&&e.textContent!==s)e.textContent=s;}
    var header=el('header','mobile-lite-header','mobile-lite-header');
    var headerRow=el('div',null,'mobile-lite-header-row');
    var lang=button('mobile-lite-language','mobile-lite-action');
    var project=button('mobile-lite-project-toggle','mobile-lite-action mobile-lite-project-toggle');
    var notice=el('p','mobile-lite-desktop-note','mobile-lite-desktop-note');
    headerRow.appendChild(brand);headerRow.appendChild(lang);headerRow.appendChild(project);header.appendChild(headerRow);header.appendChild(notice);
    topbar.parentNode.insertBefore(header,topbar);
    topbar.id=topbar.id||'mobile-lite-project-panel';
    project.setAttribute('aria-controls',topbar.id);project.setAttribute('aria-expanded','false');
    var title=el('header','mobile-lite-calc-title','mobile-lite-calc-title');
    var heading=el('h1','mobile-lite-calc-heading');var badge=el('span','mobile-lite-calc-badge');
    title.appendChild(heading);title.appendChild(badge);
    room.parentNode.insertBefore(title,room);
    var devices=room.querySelector('.devices-card-inline'), advanced=document.getElementById('advanced-inputs');
    var options=el('details','mobile-lite-options','mobile-lite-options');
    var summary=el('summary','mobile-lite-options-summary','mobile-lite-options-summary');
    var summaryName=el('strong','mobile-lite-options-name'),summaryDetail=el('span','mobile-lite-options-detail');
    summary.appendChild(summaryName);summary.appendChild(summaryDetail);options.appendChild(summary);
    // Placeholder anchors preserve the exact original desktop DOM order on resize.
    var devMarker=document.createComment('mobile-lite equipment position'),advMarker=document.createComment('mobile-lite advanced position');
    if(devices)devices.parentNode.insertBefore(devMarker,devices);
    if(advanced)advanced.parentNode.insertBefore(advMarker,advanced);
    var management=document.getElementById('calc-workflow-card');
    var manage=button('mobile-lite-manage-toggle','mobile-lite-manage-toggle');
    var manageTitle=el('strong','mobile-lite-manage-title'),manageCount=el('span','mobile-lite-manage-count');
    manage.appendChild(manageTitle);manage.appendChild(manageCount);
    manage.setAttribute('aria-expanded','false');manage.setAttribute('aria-controls','calc-room-table-wrap calc-workflow-summary calc-workflow-toolbar');
    if(management){
      management.insertBefore(manage,management.firstChild);
      management.setAttribute('data-mobile-lite-expanded','false');
      manage.addEventListener('click',function(){
        var open=management.getAttribute('data-mobile-lite-expanded')!=='true';
        management.setAttribute('data-mobile-lite-expanded',String(open));manage.setAttribute('aria-expanded',String(open));
      });
    }
    var calcButton=document.getElementById('workflow-calc-btn'), results=document.getElementById('clarity-results-panel');
    if(calcButton&&results){
      calcButton.addEventListener('click',function(){
        if(!media.matches||!Array.isArray(window.hist))return;
        // Compare record identities after the existing calculation handler; an invalid click does not scroll.
        var prior=window.hist.slice();
        setTimeout(function(){
          if(!media.matches||!Array.isArray(window.hist)||!window.hist.length)return;
          var changed=prior.length!==window.hist.length||prior.some(function(record,i){return record!==window.hist[i];});
          if(changed){
            syncText();
            results.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
          }
        },220);
      },true);
    }
    // Six original routes, now direct, with purpose-built, consistent outline icons.
    var routes=[
      {id:'dashboard',ar:'الحساب',en:'Calculate',arFull:'حاسبة التكييف',enFull:'HVAC calculator',icon:'<rect x="5" y="2.8" width="14" height="18.4" rx="3"/><path d="M8.5 6.7h7M9 11h.01M15 11h.01M9 15h.01M15 15h.01M9 18h.01M15 18h.01" stroke-linecap="round" stroke-width="2.3"/>'},
      {id:'equipment',ar:'الوحدات',en:'Units',arFull:'قاعدة وحدات التكييف',enFull:'Equipment database',icon:'<rect x="2.5" y="4.5" width="19" height="12.4" rx="3"/><path d="M5.5 12.5h13M7 19h10M17.5 8.5h.01" stroke-linecap="round"/>'},
      {id:'tech',ar:'التقرير',en:'Report',arFull:'التقرير الفني',enFull:'Technical report',icon:'<path d="M7 3h6.5L19 8.5V20a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M13 3v6h6M8.5 13h7M8.5 16.5h7"/>'},
      {id:'hist',ar:'السعر',en:'Quote',arFull:'عرض السعر التجاري',enFull:'Commercial quotation',icon:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 7h6M9 11h6M9 15h4" />'},
      {id:'projects',ar:'المشاريع',en:'Projects',arFull:'المشاريع المحفوظة',enFull:'Saved projects',icon:'<path d="M3 7.5V6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 9h18"/>'},
      {id:'settings',ar:'الضبط',en:'Settings',arFull:'الإعدادات',enFull:'Settings',icon:'<path d="M4 6h8m4 0h4M4 12h3m4 0h9M4 18h11m4 0h1"/><circle cx="14" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'}
    ];
    nav.classList.add('mobile-glass-nav');
    routes.forEach(function(route){
      var b=document.getElementById('mobile-nav-'+route.id);if(!b)return;
      var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
      svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.65');
      svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
      svg.innerHTML=route.icon;
      var original=b.querySelector('svg');if(original)original.replaceWith(svg);else b.insertBefore(svg,b.firstChild);
      nav.appendChild(b);
      route.button=b;route.label=b.querySelector('.mobile-nav-label');
    });
    function isArabic(){return document.documentElement.lang!=='en';}
    lang.addEventListener('click',function(){var target=document.getElementById('desktop-lang-btn');if(target)target.click();});
    project.addEventListener('click',function(){
      var open=topbar.getAttribute('data-mobile-lite-open')!=='true';
      topbar.setAttribute('data-mobile-lite-open',String(open));project.setAttribute('aria-expanded',String(open));
    });
    function selectLabel(id){var s=document.getElementById(id);return s&&s.selectedOptions[0]?s.selectedOptions[0].textContent.trim():'';}
    function updateOptions(){
      if(!media.matches)return;
      var ar=isArabic(), parts=[];
      if(advanced&&advanced.style.display!=='none'&&!advanced.hidden){
        var wall=selectLabel('inp-insulation-type'), exposure=selectLabel('inp-exposure-type'), win=document.getElementById('inp-window-area');
        if(wall)parts.push(wall);
        if(win&&win.value&&Number(win.value)>0) parts.push((ar?'نوافذ ':'Windows ')+win.value+' m²');
        if(exposure)parts.push(exposure);
      }
      var total=document.getElementById('dev-total'),val=document.getElementById('val-dtot');
      if(total&&val&&total.style.display!=='none')parts.push((ar?'أجهزة ':'Devices ')+val.textContent.trim());
      else parts.push(ar?'لا أجهزة':'No devices');
      setText(summaryDetail,parts.join(' / '));
    }
    function syncText(){
      var ar=isArabic();
      setText(notice,ar?'لتجربة كاملة، يُنصح باستخدام الكمبيوتر.':'For the full experience, we recommend a computer.');
      setText(heading,ar?'حاسبة التكييف':'HVAC calculator');
      setText(badge,ar?'تقدير مبدئي':'Preliminary');
      setText(project,ar?'المشروع':'Project');
      project.setAttribute('aria-label',ar?'بيانات المشروع والحفظ والحساب':'Project details, save and account');
      setText(lang,ar?'EN':'AR');lang.setAttribute('aria-label',ar?'English':'العربية');
      setText(summaryName,ar?'العزل والأجهزة':'Insulation & devices');
      setText(manageTitle,ar?'إدارة الغرف والوحدات':'Rooms & units');
      var count=Array.isArray(window.hist)?window.hist.reduce(function(sum,row){return sum+Math.max(1,Number(row.roomCount)||1);},0):0;
      setText(manageCount,(ar?'الغرف: ':'Rooms: ')+count);
      routes.forEach(function(route){
        if(!route.button)return;
        setText(route.label,ar?route.ar:route.en);
        var full=ar?route.arFull:route.enFull;
        if(route.button.getAttribute('aria-label')!==full)route.button.setAttribute('aria-label',full);
      });
      updateOptions();
    }
    function layout(){
      var active=media.matches;
      shell.classList.toggle('mobile-lite-active',active);
      if(active){
        if(devices&&devices.parentNode!==options){room.insertBefore(options,devMarker);options.appendChild(devices);}
        if(advanced&&advanced.parentNode!==options){if(!options.parentNode)room.insertBefore(options,advMarker);options.appendChild(advanced);}
        if(!topbar.hasAttribute('data-mobile-lite-open'))topbar.setAttribute('data-mobile-lite-open','false');
        project.setAttribute('aria-expanded',topbar.getAttribute('data-mobile-lite-open')==='true'?'true':'false');
      }else{
        if(devices&&devices.parentNode===options)devMarker.parentNode.insertBefore(devices,devMarker.nextSibling);
        if(advanced&&advanced.parentNode===options)advMarker.parentNode.insertBefore(advanced,advMarker.nextSibling);
        if(options.parentNode)options.remove();
        topbar.removeAttribute('data-mobile-lite-open');
        project.setAttribute('aria-expanded','false');
      }
      syncText();
    }
    // The native mobile nav already mirrors the original page controls; only presentation changes.
    var navObserver=new MutationObserver(syncText);
    routes.forEach(function(route){if(route.button)navObserver.observe(route.button,{subtree:true,childList:true,characterData:true});});
    var langObserver=new MutationObserver(syncText);langObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    var devList=document.getElementById('dev-list'),devTotal=document.getElementById('dev-total');
    var optionsObserver=new MutationObserver(updateOptions);
    if(devList)optionsObserver.observe(devList,{childList:true,subtree:true,characterData:true});
    if(devTotal)optionsObserver.observe(devTotal,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['style']});
    if(advanced)optionsObserver.observe(advanced,{attributes:true,attributeFilter:['style','hidden']});
    if(management){var activeRoomList=document.getElementById('calc-room-table-wrap');if(activeRoomList){var manageObserver=new MutationObserver(syncText);manageObserver.observe(activeRoomList,{childList:true,subtree:true});}}
    room.addEventListener('input',updateOptions);room.addEventListener('change',updateOptions);
    if(media.addEventListener)media.addEventListener('change',layout);else media.addListener(layout);
    layout();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
