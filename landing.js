(function () {
  'use strict';
  window.dataLayer = window.dataLayer || [];
  function track() { window.dataLayer.push(arguments); }
  track('js', new Date());
  track('config', 'G-3FZ87Q1V31');
  var translations = {
    visualTitle:'From separate files to one connected project',
    visualTry:'Try the calculator yourself ↓',
    traditionalKicker:'Traditional workflow',
    traditionalTitle:'Excel sheets, calculations and separate files',
    traditionalPointOne:'Enter room data, build template formulas and review them.',
    traditionalPointTwo:'Compare equipment in catalogues, then transfer the results.',
    traditionalPointThree:'Prepare reports and quotations and maintain links across files.',
    traditionalCaption:'Illustrative example data, not an approved Excel template.',
    platformKicker:'With AirCalc Pro',
    platformTitle:'Calculations, review and quotations in one workflow',
    platformPointOne:'Add rooms and dimensions; see required load and selected capacity.',
    platformPointTwo:'Review airflow, ducts and alerts within the project.',
    platformPointThree:'Select equipment, price line items, then prepare reports and quotations.',
    platformCaption:'Actual platform screenshot. Final design approval remains with a qualified engineer.',
    navCompare:'Compare', navWorkflow:'Project workflow', navPlans:'Access and plans', tryNow:'Try now',
    eyebrow:'HVAC calculations, from the first estimate to a quotation',
    intro:'Bring your HVAC study into one workflow instead of switching between calculators, Excel sheets and quotation files.',
    access:'Tools are free. One guest project; multiple projects with a free account.',
    tryTitle:'Quick estimate of AC type and unit capacity', quickEstimate:'Preliminary estimate only',
    tryIntro:'Enter your space details and installation preference for an estimate of cooling demand, unit type and suggested capacity.',
    quickScope:'A quick calculator, not a detailed design study or a final equipment selection.',
    nextTitle:'For detailed design and a project quotation',
    nextDescription:'Open AirCalc Pro to add project rooms, review loads and ducts, compare equipment, and prepare technical reports and quotations.',
    room:'Space use', residential:'Residential', office:'Office', retail:'Retail', installation:'Preferred installation',
    wall:'Wall mounted', ceiling:'Ceiling cassette', concealed:'Ducted concealed',
    area:'Floor area (m²)', height:'Ceiling height (m)', people:'Number of people', watts:'Additional equipment loads (W)',
    recalculate:'Calculate estimate', auto:'Results update when valid inputs change.', required:'Estimated required cooling load',
    suggestion:'Suggestion based on installation preference', detailed:'Try the platform now',
    notTransferred:'This is a standalone trial. Enter your project data in the platform to complete the study.',
    basisTitle:'Estimate basis and limitations',
    limits:'For preliminary estimation only, not a detailed load calculation or an approved model selection. Climate, insulation, glazing, orientation, ventilation and equipment conditions can change the result. Do not use this trial for healthcare design.',
    compareTitle:'Same project. A more connected workflow.',
    compareIntro:'Excel is powerful when formulas and files are maintained. The difference here is connecting calculations, equipment, reports and quotations in the same project.',
    task:'Project task', manual:'Manual workflow', excel:'Excel sheets', data:'Room data',
    manualData:'Record dimensions and assumptions across notes or separate files', excelData:'Build and maintain your own template', appData:'Room inputs and results in one project',
    changes:'A dimension or load changes', manualChanges:'Recalculate and check copied values', excelChanges:'Updates depend on template formulas and links', appChanges:'Recalculate results linked to the inputs',
    equipment:'Equipment comparison', manualEquipment:'Consult catalogues and record alternatives', excelEquipment:'Needs an equipment dataset and ongoing maintenance', appEquipment:'A catalogue with sources and explicitly missing fields',
    quote:'Reports and quotations', manualQuote:'Transfer results into a separate document', excelQuote:'Format and connect reporting templates', appQuote:'Project results feed the report and pricing items',
    review:'Engineering review', manualReview:'Engineer-maintained checklist', excelReview:'Alerts depend on rules added to the template', appReview:'Data-based alerts; final approval stays with the engineer',
    fair:'A workflow comparison, not a guaranteed time saving or a claim of better formula accuracy than a reviewed Excel template.',
    workflowTitle:'From room dimensions to a clearer decision', stepOne:'Design the project', stepOneText:'Add rooms, dimensions, occupants and equipment loads.',
    stepTwo:'Review and select', stepTwoText:'Review load, capacity, airflow and alerts before approving a selection.',
    stepThree:'Prepare the quotation', stepThreeText:'Select equipment, enter prices, then review totals and tax.',
    flowDemoKicker:'Interactive example · Office',flowDemoTitle:'Change the floor area and see how unit sizing responds',
    flowDemoIntro:'2.8 m ceiling, two occupants, and 100 W of equipment. Change only the office floor area.',
    flowAreaLabel:'Office floor area',flowLoad:'Preliminary cooling load',flowAir:'Estimated supply airflow',
    flowSelection:'Suggested nominal capacity',flowSplit:'Wall-mounted split',flowNominal:'Preliminary capacity, not an approved model',
    flowQuote:'Before the quotation',flowQuoteUnit:'Review selected capacity',
    flowQuoteNote:'Review equipment selection and prices inside your project. This example does not create an actual quotation.',
    flowDemoNote:'Standalone example using the general estimation engine. Nominal, preliminary results; not a detailed calculation or engineering approval.',
    flowNoScript:'This example requires JavaScript.',
    preview:'The current quotation interface and project summary. Prices and equipment data depend on your project inputs.',
    summaryPreview:'Project summary', pricingPreview:'Quotation line items',
    pricingCaption:'Equipment, installation and accessories pricing inputs. Displayed values are examples, not market prices.',
    closing:'Start with an estimate. Complete your project in one place.',
    closingText:'Calculations, reports and exports are free. A free account enables multiple saved projects.',
    footer:'Supports study and pricing; does not replace qualified engineering approval.', contact:'Contact us'
  };
  var nodes = Array.from(document.querySelectorAll('[data-i18n]'));
  var arabic = {};
  nodes.forEach(function (node) { arabic[node.dataset.i18n] = node.textContent; });
  var language = 'ar';
  var form = document.getElementById('quick-form');
  var ids = {area:'quick-area',height:'quick-height',people:'quick-people',watts:'quick-watts',room:'quick-room',installation:'quick-install'};
  var outputIds = ['quick-load','quick-tr','quick-cfm','quick-type','quick-size'];
  var names = { split:['سبليت جداري','Wall-mounted split'],cassette:['كاسيت سقفي','Ceiling cassette'],ducted:['سبليت مخفي بدكت','Concealed ducted split'] };
  function text(ar,en) { return language === 'ar' ? ar : en; }
  function write(id,value) { document.getElementById(id).textContent = value; }
  function format(value,decimals) { return value.toLocaleString('en-US',{maximumFractionDigits:decimals || 0}); }
  function update() {
    var input = {};
    Object.keys(ids).forEach(function (key) {
      var field = document.getElementById(ids[key]);
      input[key] = field.tagName === 'SELECT' ? field.value : field.valueAsNumber;
      field.removeAttribute('aria-invalid');
    });
    var api = window.AirCalcLandingEstimator;
    var result = api ? api.estimate(input, (window.__AIRCALC_BOOT_DATA__ || {}).ROOMS, window.AirCalcEngineering) : {ok:false,errors:['engine']};
    var error = document.getElementById('quick-error');
    error.hidden = result.ok;
    if (!result.ok) {
      outputIds.forEach(function(id){write(id,'—');});
      write('quick-basis','');write('quick-type-note','');
      document.getElementById('quick-image').hidden = true;
      result.errors.forEach(function (key) { if(ids[key])document.getElementById(ids[key]).setAttribute('aria-invalid','true'); });
      error.textContent = result.errors.indexOf('engine') >= 0
        ? text('تعذر تحميل محرك الحساب. أعد تحميل الصفحة أو افتح المنصة.','The calculation engine could not load. Reload the page or open the platform.')
        : text('أدخل مساحة من 4 إلى 500 م²، وارتفاعًا من 2 إلى 6 م، وعدد أشخاص صحيحًا من 0 إلى 100، وأحمال أجهزة من 0 إلى 20000 واط.','Enter an area from 4 to 500 m², height from 2 to 6 m, a whole number of people from 0 to 100, and equipment loads from 0 to 20000 W.');
      return;
    }
    write('quick-load',format(result.calculation.totalBtuh));write('quick-tr',format(result.calculation.tr,2));write('quick-cfm',format(result.calculation.supplyCfm));
    write('quick-type',names[result.type][language === 'ar' ? 0 : 1]);
    write('quick-size',result.quantity+' × '+format(result.unitBtuh)+' BTU/h '+text('لكل وحدة','per unit'));
    var img = document.getElementById('quick-image');
    img.hidden = false;img.src='./assets/equipment-types/'+result.type+'.png';img.alt=names[result.type][language === 'ar' ? 0 : 1];
    write('quick-type-note',text('سعة اسمية مقترحة وليست موديلًا من الكتالوج. راجع توزيع الوحدات ومساحة التركيب'+(result.type==='ducted'?' وتصميم الدكت والضغط الساكن.':'.'),
      'Suggested nominal capacity, not a catalogue model. Review unit distribution and installation space'+(result.type==='ducted'?', duct design and static pressure.':'.')));
    write('quick-basis',text('نفس محرك التقدير العام في المنصة: الحجم × معامل الاستخدام ('+result.factor+' BTU/h لكل م³)، مع حمل الأشخاص والأجهزة وهامش 10%. لا يشمل مدخلات العزل والزجاج والمناخ التفصيلية.',
      'Uses the platform’s general estimation engine: volume × use factor ('+result.factor+' BTU/h per m³), plus people and equipment loads, with a 10% margin. Detailed insulation, glazing and climate inputs are not included.'));
  }
  function applyLanguage(next) {
    language = next === 'en' ? 'en' : 'ar';
    document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';
    nodes.forEach(function(node){node.textContent=language==='en'?translations[node.dataset.i18n]:arabic[node.dataset.i18n];});
    var toggle=document.getElementById('langToggle');toggle.textContent=language==='ar'?'EN':'العربية';toggle.setAttribute('aria-label',language==='ar'?'English':'العربية');
    document.getElementById('main-nav').setAttribute('aria-label',text('التنقل','Navigation'));
    document.getElementById('compare-region').setAttribute('aria-label',text('مقارنة طرق العمل','Workflow comparison'));
    document.getElementById('product-image').alt=text('واجهة عرض السعر داخل AirCalc Pro','AirCalc Pro quotation interface');
    document.getElementById('pricing-image').alt=text('حقول أسعار المعدات والتركيب والإكسسوارات في عرض السعر','Equipment, installation and accessories pricing fields');
    document.getElementById('summary-preview-link').setAttribute('aria-label',text('تكبير صورة ملخص المشروع','Enlarge project summary image'));
    document.getElementById('pricing-preview-link').setAttribute('aria-label',text('تكبير صورة بنود عرض السعر','Enlarge quotation pricing image'));
    document.title='AirCalc Pro | '+text('حسابات التكييف وعروض الأسعار','HVAC calculations and quotations');
    document.querySelectorAll('a[href*="pricing.html"]').forEach(function(link){link.href='./pricing.html?lang='+language;});
    try{localStorage.setItem('aircalc-landing-language',language);}catch(_){}
    update();
  }
  form.addEventListener('input',update);form.addEventListener('change',update);
  form.addEventListener('submit',function(event){event.preventDefault();update();if(document.getElementById('quick-error').hidden)track('event','landing_estimate_calculated',{language:language});});
  document.getElementById('langToggle').addEventListener('click',function(){applyLanguage(language==='ar'?'en':'ar');});
  var preferred=new URLSearchParams(location.search).get('lang');
  try{preferred=preferred||localStorage.getItem('aircalc-landing-language');}catch(_){}
  applyLanguage(preferred);
  if (typeof navigator !== 'undefined' && navigator.serviceWorker && location.protocol !== 'file:') {
    if(window.AppPwa) window.AppPwa.start();
  }
  track('event','landing_page_view',{language:language,page:'root_landing'});
  document.querySelectorAll('a[href*="app/index.html"]').forEach(function(link){link.addEventListener('click',function(){track('event','start_calculating_click',{language:language,page:'root_landing'});});});
}());
