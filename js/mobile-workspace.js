(function () {
  'use strict';
  function init() {
    var shell = document.querySelector('.desktop-shell');
    var topbar = document.querySelector('.desktop-topbar');
    if (!shell || !topbar || document.getElementById('app-mobile-nav')) return;
    var brand = document.createElement('a');
    brand.className = 'app-mobile-brand'; brand.href = './index.html';
    var logo = document.querySelector('.desktop-sidebar-logo');
    if (logo) { var brandLogo=logo.cloneNode(true);brandLogo.alt='';brand.appendChild(brandLogo); }
    var brandName = document.createElement('span'); brandName.textContent = 'AirCalc Pro'; brand.appendChild(brandName);
    topbar.parentNode.insertBefore(brand, topbar);
    var nav = document.createElement('nav'); nav.id = 'app-mobile-nav'; nav.className = 'app-mobile-nav';
    var routes = [['dashboard','calc'],['tech','tech'],['hist','hist'],['projects','projects'],['equipment','equipment'],['settings','settings']];
    var entries = [];
    routes.forEach(function (route) {
      var source = document.getElementById('dni-' + route[0]); if (!source) return;
      var button = document.createElement('button'); button.type = 'button'; button.id = 'mobile-nav-' + route[0];
      var icon = source.querySelector('svg'); if (icon) { var copy = icon.cloneNode(true); copy.setAttribute('aria-hidden','true'); button.appendChild(copy); }
      var label = document.createElement('span'); label.className = 'mobile-nav-label'; button.appendChild(label);
      button.addEventListener('click', function () { source.click(); window.scrollTo({top:0,behavior:'instant'}); sync(); });
      nav.appendChild(button); entries.push({source:source,button:button,label:label,panel:'p-'+route[1]});
    });
    document.body.appendChild(nav);
    var queued = false;
    function sync() {
      queued = false;
      var ar = document.documentElement.lang !== 'en';
      nav.setAttribute('aria-label',ar?'التنقل الرئيسي':'Main navigation');
      entries.forEach(function(entry){
        var sourceLabel = entry.source.querySelector('.desktop-nav-label');
        var title = (sourceLabel || entry.source).textContent.trim();
        entry.label.textContent = title; entry.button.title = title;
        var panel = document.getElementById(entry.panel);
        if (panel && panel.classList.contains('on')) entry.button.setAttribute('aria-current','page');
        else entry.button.removeAttribute('aria-current');
      });
      document.querySelectorAll('.workspace-main .panel table').forEach(function(table){
        if (table.parentElement.classList.contains('mobile-table-scroll')) return;
        var wrap = document.createElement('div'); wrap.className = 'mobile-table-scroll'; wrap.tabIndex = 0;
        wrap.setAttribute('role','region');wrap.setAttribute('aria-label',ar?'جدول البيانات':'Data table');
        table.parentNode.insertBefore(wrap,table);wrap.appendChild(table);
      });
    }
    function schedule() { if(!queued){queued=true;requestAnimationFrame(sync);} }
    var workspace = document.querySelector('.workspace-main');
    var observer = new MutationObserver(schedule);
    if(workspace)observer.observe(workspace,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
    var sideNav = document.querySelector('.desktop-sidebar-nav');
    if(sideNav)observer.observe(sideNav,{subtree:true,childList:true,characterData:true});
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
}());
