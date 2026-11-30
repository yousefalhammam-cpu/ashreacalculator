(function () {
  'use strict';
  var english = {
    open:'Open platform', eyebrow:'Access and plans', title:'Your engineering tools are free',
    intro:'No paid subscription is required for calculations, technical reports or quotation exports.',
    current:'Available now', guest:'Without an account', free:'Free',
    tools:'All calculation, duct, report and export tools.', one:'Save and update one project locally.',
    local:'Local data belongs to this browser and device.', start:'Start calculating',
    account:'Free account', same:'The same calculation, reporting and export tools.',
    multiple:'Save multiple projects after signing in.', sync:'Sync projects online when the cloud service is available.',
    signin:'Open platform and sign in',
    registration:'Sign in to access all features',
    registrationNote:'Registration is free. No paid subscription is required.',
    limit:'Saving a second guest project asks you to register for free. Your first project is not deleted.',
    plans:'Plans',
    soon:'Coming soon',
    futureNote:'Not for sale. No final prices or paid restrictions are active. These are proposals, not available services.',
    pro:'Company branding and customized report and quotation templates.', team:'Team',
    teamText:'Shared workspace, roles and permissions, and standardized team templates.',
    scope:'Engineering scope',
    disclaimer:'For preliminary estimation only. Results are not final design approval or proof of compliance. A qualified engineer must review project conditions, manufacturer data and adopted requirements.',
    home:'Back to home'
  };
  var nodes = Array.from(document.querySelectorAll('[data-copy]'));
  var arabic = {};
  nodes.forEach(function (node) { arabic[node.dataset.copy] = node.textContent; });
  var button = document.getElementById('language');
  function setLanguage(language) {
    var en = language === 'en';
    document.documentElement.lang = en ? 'en' : 'ar';
    document.documentElement.dir = en ? 'ltr' : 'rtl';
    nodes.forEach(function (node) { node.textContent = (en ? english : arabic)[node.dataset.copy]; });
    button.textContent = en ? 'العربية' : 'EN';
    button.setAttribute('aria-label', en ? 'العربية' : 'English');
    document.title = 'AirCalc Pro | ' + (en ? 'Access and plans' : 'الوصول والباقات');
    try { localStorage.setItem('aircalc-pricing-language', en ? 'en' : 'ar'); } catch (_) {}
  }
  button.addEventListener('click', function () { setLanguage(document.documentElement.lang === 'ar' ? 'en' : 'ar'); });
  var preferred = new URLSearchParams(location.search).get('lang');
  try { preferred = preferred || localStorage.getItem('aircalc-pricing-language'); } catch (_) {}
  setLanguage(preferred === 'en' ? 'en' : 'ar');
}());
