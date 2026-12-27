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
    var dimensions=document.getElementById('dim-grid'),volume=room.querySelector('.room-volume-field');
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
    var extras=el('div','mobile-lite-extra-menu','mobile-lite-extra-menu');extras.hidden=true;
    var extrasTitle=el('div','mobile-lite-menu-title','mobile-lite-menu-title');extras.appendChild(extrasTitle);
    var more=button('mobile-lite-more','mobile-lite-more');more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls',extras.id);
    var moreIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    moreIcon.setAttribute('viewBox','0 0 24 24');moreIcon.setAttribute('aria-hidden','true');moreIcon.innerHTML='<circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/>';
    var moreLabel=el('span',null,'mobile-nav-label');more.appendChild(moreIcon);more.appendChild(moreLabel);
    var extraButtons=['tech','hist','settings'].map(function(x){return document.getElementById('mobile-nav-'+x);}).filter(Boolean);
    extraButtons.forEach(function(b){extras.appendChild(b);b.addEventListener('click',function(){closeMore(false);});});
    nav.appendChild(more);nav.appendChild(extras);
    function isArabic(){return document.documentElement.lang!=='en';}
    function menuOpen(){return !extras.hidden;}
    function closeMore(focus){
      extras.hidden=true;more.setAttribute('aria-expanded','false');
      if(focus&&media.matches)more.focus();
    }
    function openMore(){
      if(!media.matches)return;
      extras.hidden=false;more.setAttribute('aria-expanded','true');
      if(extraButtons[0])extraButtons[0].focus();
    }
    more.addEventListener('click',function(){if(menuOpen())closeMore(false);else openMore();});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menuOpen())closeMore(true);});
    document.addEventListener('click',function(e){if(menuOpen()&&!extras.contains(e.target)&&!more.contains(e.target))closeMore(false);});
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
      setText(moreLabel,ar?'المزيد':'More');setText(extrasTitle,ar?'الأدوات المتقدمة':'Advanced tools');
      setText(manageTitle,ar?'إدارة الغرف والوحدات':'Rooms & units');
      var count=Array.isArray(window.hist)?window.hist.reduce(function(sum,row){return sum+Math.max(1,Number(row.roomCount)||1);},0):0;
      setText(manageCount,(ar?'الغرف: ':'Rooms: ')+count);
      setText(document.querySelector('#mobile-nav-dashboard .mobile-nav-label'),ar?'الحساب':'Calculate');
      setText(document.querySelector('#mobile-nav-equipment .mobile-nav-label'),ar?'الوحدات':'Equipment');
      setText(document.querySelector('#mobile-nav-projects .mobile-nav-label'),ar?'المشاريع':'Projects');
      var current=extraButtons.some(function(b){return b.getAttribute('aria-current')==='page';});
      if(more.getAttribute('data-current')!==String(current))more.setAttribute('data-current',String(current));
      updateOptions();
    }
    function layout(){
      var active=media.matches;
      shell.classList.toggle('mobile-lite-active',active);
      if(active){
        // Restore the already-published v47 mobile DOM when returning from desktop.
        if(results&&room.nextElementSibling!==results)room.insertAdjacentElement('afterend',results);
        if(volume&&dimensions&&volume.parentNode!==dimensions){dimensions.appendChild(volume);volume.classList.remove('row1');}
        if(devices&&devices.parentNode!==options){room.insertBefore(options,devMarker);options.appendChild(devices);}
        if(advanced&&advanced.parentNode!==options){if(!options.parentNode)room.insertBefore(options,advMarker);options.appendChild(advanced);}
        if(!topbar.hasAttribute('data-mobile-lite-open'))topbar.setAttribute('data-mobile-lite-open','false');
        project.setAttribute('aria-expanded',topbar.getAttribute('data-mobile-lite-open')==='true'?'true':'false');
      }else{
        closeMore(false);
        if(devices&&devices.parentNode===options)devMarker.parentNode.insertBefore(devices,devMarker.nextSibling);
        if(advanced&&advanced.parentNode===options)advMarker.parentNode.insertBefore(advanced,advMarker.nextSibling);
        if(options.parentNode)options.remove();
        // Desktop uses the previous v45 arrangement and stylesheet; mobile is unchanged.
        if(results&&results.nextElementSibling!==room)room.parentNode.insertBefore(results,room);
        if(volume&&dimensions){if(volume.parentNode===dimensions)dimensions.insertAdjacentElement('afterend',volume);volume.classList.add('row1');}
        topbar.removeAttribute('data-mobile-lite-open');
        project.setAttribute('aria-expanded','false');
      }
      if(typeof window.syncDesktopWorkflowPlacement==='function')window.syncDesktopWorkflowPlacement();
      syncText();
    }
    // The native mobile nav already mirrors the original page controls; only presentation changes.
    var navObserver=new MutationObserver(syncText);
    extraButtons.forEach(function(b){navObserver.observe(b,{attributes:true,attributeFilter:['aria-current']});});
    ['dashboard','equipment','projects'].forEach(function(k){var b=document.getElementById('mobile-nav-'+k);if(b)navObserver.observe(b,{subtree:true,childList:true,characterData:true});});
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
