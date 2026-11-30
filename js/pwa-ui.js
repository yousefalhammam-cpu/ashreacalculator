(function () {
  'use strict';
  var started = false, registration = null, installPrompt = null, updateReady = false;
  var cacheReady = false, startError = false, statusVersion = '', initialized = false;
  var section, installButton, updateButton, reloadButton, notice;
  function ar() { return document.documentElement.lang !== 'en'; }
  function text(a,b) { return ar() ? a : b; }
  function standalone() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
  function ios() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function write(id,value) { var el=document.getElementById(id);if(el)el.textContent=value; }
  function render() {
    if(!section)return;
    section.setAttribute('aria-label',text('تثبيت التطبيق والعمل دون اتصال','Install and offline availability'));
    write('pwa-title',text('التطبيق والعمل دون اتصال','App and offline availability'));
    write('pwa-connection-label',text('الاتصال','Connection'));
    write('pwa-connection',navigator.onLine?text('متصل','Online'):text('دون اتصال','Offline'));
    write('pwa-cache-label',text('ملفات الحساب والتصدير','Calculation and export files'));
    write('pwa-cache',cacheReady?text('جاهزة دون اتصال','Ready offline'):startError?text('تعذر تجهيز الملفات؛ أعد المحاولة متصلًا','Setup failed; retry online'):text('لم تكتمل الجاهزية دون اتصال بعد','Offline setup is not complete yet'));
    write('pwa-install-label',text('التثبيت','Installation'));
    write('pwa-install-state',standalone()?text('يعمل كتطبيق مستقل','Running as an installed app'):text('يعمل داخل المتصفح','Running in the browser'));
    write('pwa-limits',text('الحسابات والحفظ المحلي والتصدير متاحة بعد تجهيز الملفات. تسجيل الدخول والمزامنة والذكاء الاصطناعي السحابي تتطلب اتصالًا.','Calculations, local saves and exports are available after setup. Sign-in, sync and cloud AI require a connection.'));
    installButton.textContent=standalone()?text('التطبيق مثبت','App installed'):installPrompt?text('تثبيت التطبيق','Install app'):text('طريقة التثبيت','Installation options');
    installButton.disabled=standalone();
    updateButton.textContent=text('التحقق من تحديث','Check for updates');
    reloadButton.textContent=text('تطبيق التحديث','Apply update');reloadButton.hidden=!updateReady;
    write('pwa-update-note',updateReady?text('تحديث جاهز. احفظ مشروعك قبل تطبيقه.','Update ready. Save your project before applying it.'):'');
    section.dataset.offlineReady=String(cacheReady);
    if(statusVersion)section.dataset.cacheVersion=statusVersion;
  }
  function show(message) { if(!notice)return;notice.textContent=message;notice.hidden=!message; }
  async function refreshCacheStatus() {
    if(!navigator.serviceWorker || !navigator.serviceWorker.controller){cacheReady=false;render();return;}
    try{
      var response=await new Promise(function(resolve,reject){
        var channel=new MessageChannel(),timer=setTimeout(function(){channel.port1.close();reject(Error('status timeout'));},5000);
        channel.port1.onmessage=function(event){clearTimeout(timer);channel.port1.close();resolve(event.data || {});};
        navigator.serviceWorker.controller.postMessage({type:'PWA_STATUS'},[channel.port2]);
      });
      cacheReady=response.ready===true;statusVersion=response.version||'';startError=false;
    }catch(_){cacheReady=false;}
    render();
  }
  async function start() {
    if(started)return registration;
    started=true;
    if(!('serviceWorker' in navigator) || !window.isSecureContext){startError=true;render();return null;}
    var local=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    if(local && !new URLSearchParams(location.search).has('pwa-test') && !standalone()){
      registration=await navigator.serviceWorker.getRegistration(new URL('./sw.js',document.baseURI).href);
      if(registration)refreshCacheStatus();
      return registration;
    }
    try{
      registration=await navigator.serviceWorker.register(new URL('./sw.js',document.baseURI).href,{updateViaCache:'none'});
      registration.addEventListener('updatefound',function(){
        var installing=registration.installing;
        if(installing)installing.addEventListener('statechange',function(){if(installing.state==='installed' && navigator.serviceWorker.controller){updateReady=true;render();}});
      });
      navigator.serviceWorker.ready.then(refreshCacheStatus);refreshCacheStatus();
      return registration;
    }catch(_){startError=true;started=false;render();return null;}
  }
  function buildUI() {
    if(initialized)return;initialized=true;
    var host=document.getElementById('p-settings');if(!host)return;
    section=document.createElement('section');section.className='pwa-settings';section.id='pwa-settings';
    section.innerHTML='<h2 id="pwa-title"></h2><dl><div><dt id="pwa-connection-label"></dt><dd id="pwa-connection"></dd></div><div><dt id="pwa-cache-label"></dt><dd id="pwa-cache" role="status"></dd></div><div><dt id="pwa-install-label"></dt><dd id="pwa-install-state"></dd></div></dl><p id="pwa-limits"></p><div class="pwa-actions"><button type="button" id="pwa-install"></button><button type="button" id="pwa-check-update"></button><button type="button" id="pwa-reload" hidden></button></div><p id="pwa-update-note" role="status"></p><p id="pwa-notice" role="status" hidden></p>';
    host.appendChild(section);
    installButton=document.getElementById('pwa-install');updateButton=document.getElementById('pwa-check-update');reloadButton=document.getElementById('pwa-reload');notice=document.getElementById('pwa-notice');
    installButton.addEventListener('click',async function(){
      if(installPrompt){var prompt=installPrompt;installPrompt=null;await prompt.prompt();await prompt.userChoice;render();}
      else show(ios()?text('في Safari: مشاركة، ثم إضافة إلى الشاشة الرئيسية، ثم إضافة.','In Safari: Share, Add to Home Screen, then Add.'):text('افتح قائمة المتصفح واختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية إذا كان الخيار متاحًا.','Open the browser menu and choose Install app or Add to Home Screen when available.'));
    });
    updateButton.addEventListener('click',async function(){
      updateButton.disabled=true;
      try{var reg=registration||await start();if(reg){await reg.update();await refreshCacheStatus();show(cacheReady?text('تم التحقق من الملفات.','Files checked.'):text('انتظر اكتمال تجهيز الملفات أو أعد المحاولة متصلًا.','Wait for setup to complete or retry online.'));}else show(text('افتح الموقع عبر HTTPS لتجهيز التطبيق.','Open the site over HTTPS to set up the app.'));}
      catch(_){show(text('تعذر التحقق من التحديث. جرّب عند توفر الاتصال.','Could not check for updates. Retry when connected.'));}
      finally{updateButton.disabled=false;}
    });
    reloadButton.addEventListener('click',function(){if(window.confirm(text('احفظ مشروعك أولًا. هل تريد تحديث الصفحة الآن؟','Save your project first. Reload the page now?')))location.reload();});
    new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    render();
  }
  window.addEventListener('beforeinstallprompt',function(event){event.preventDefault();installPrompt=event;render();});
  window.addEventListener('appinstalled',function(){installPrompt=null;show(text('تم تثبيت التطبيق.','App installed.'));render();});
  window.addEventListener('online',function(){render();if(registration)refreshCacheStatus();});
  window.addEventListener('offline',render);
  if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('controllerchange',refreshCacheStatus);
  function init(){buildUI();start();}
  window.AppPwa={start:start,refresh:refreshCacheStatus};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
}());
