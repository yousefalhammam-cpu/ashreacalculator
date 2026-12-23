'use strict';

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { createAirCalcServer } = require('../local-static-server');

const APP_PORT = 5510;
const DEBUG_PORT = 9223;
const HOST = '127.0.0.1';
const APP_URL = `http://${HOST}:${APP_PORT}/app/index.html`;
const REPORT_PATH = path.join(process.cwd(), 'dist', 'browser-smoke-report.json');

function requestJson(url, timeoutMs = 1000) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`Timeout requesting ${url}`));
    });
    req.on('error', reject);
  });
}

async function waitForTarget() {
  const deadline = Date.now() + 20000;
  let lastError = null;

  while (Date.now() < deadline) {
    try {
      const targets = await requestJson(`http://${HOST}:${DEBUG_PORT}/json`);
      const target = targets.find((item) => item.url && item.url.includes('/app/index.html')) || targets[0];
      if (target && target.webSocketDebuggerUrl) return target;
    } catch (err) {
      lastError = err;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw lastError || new Error('Browser target was not available.');
}

function findBrowser() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  ];

  return candidates.find((candidate) => fs.existsSync(candidate));
}

function send(ws, method, params) {
  send.nextId = (send.nextId || 0) + 1;
  const id = send.nextId;
  ws.send(JSON.stringify({ id, method, params: params || {} }));
  return id;
}

function isBlockingLogError(entry) {
  const text = String((entry && entry.text) || '');
  const url = String((entry && entry.url) || '');

  if (/favicon\.ico/i.test(text) || /favicon\.ico/i.test(url)) return false;
  if (/Failed to load resource/i.test(text) && !/\.(js|css|json|html)(\?|$)/i.test(url)) return false;

  return true;
}

function closeBrowser(browser) {
  return new Promise((resolve) => {
    if (!browser || browser.killed) return resolve();
    browser.once('exit', () => resolve());
    browser.kill();
    setTimeout(resolve, 3000);
  });
}

// Exercised in the fresh localhost browser profile, never on a real user project.
const PDF_QA_EXPRESSION = String.raw`(async function(){
  var pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function check(ok,msg){if(!ok)throw Error(msg);}
  var record=AppEquipmentDatabase.allRecords().find(r=>r.exactModelNumber==='HSU-30HQ13/R32(T3DB-B)');
  check(record && Number(record.inputPowerKw)===2.66 && Number(record.coolingCapacityBtuH)===24000,'QA catalogue fixture missing');
  // Keep the PDF test independent of the external QR image service.
  getReportProjectLink=()=>({available:false,label:'QA local'});
  quoteMode='room'; projectSystems=[]; bundleOn=false;
  hist=[1,2].map(i=>({id:'pdf-room-'+i,en:'Office',ar:'مكتب',roomType:'Office',btu:20411,requiredBtu:20411,mkt:27000,cfm:680,tr:1.7,area:20.25,vol:56.7,ppl:2,peopleCount:2,roomCount:1}));
  qlines=hist.map((r,i)=>({roomRecordId:r.id,unitType:'split',selectedBtu:22000,qty:1,systems:[normalizeQuoteSystem({id:'pdf-unit-'+i,unitType:'split',selectedBtu:24000,qty:1})],assignment:{mode:'independent'}}));
  G('tech-project').value='Synthetic PDF QA';
  G('tech-no').value='QA-PDF';
  openDesktopView('tech');
  async function exportAndCheck(language, catalogue){
    G('report-language').value=language;
    var prior=lang, doc=document.createElement('div');
    try{lang=language;doc.innerHTML=buildPage2(invCommon());}finally{lang=prior;}
    var summary=doc.querySelector('[data-report-cooling-summary]');
    check(summary && summary.textContent.includes('48,000') && summary.textContent.includes('14.07 kW'),'PDF summary has wrong selected thermal capacity');
    if(!catalogue){
      var headers=[...doc.querySelectorAll('.room-tech-head')];
      check(headers.length===2 && headers.every(n=>n.textContent.includes('24,000')&&!n.textContent.includes('22,000')),'Room header has stale selected capacity');
    }else{
      check(doc.textContent.includes('2.66 kW')&&doc.textContent.includes('5.32 kW'),'PDF catalogue electrical data incorrect');
    }
    var validation=AppEngineeringAgent.runEngineeringValidation();
    check(validation.readiness.canReviewReport,'QA project blocked by engineering readiness: '+JSON.stringify({readiness:validation.readiness,actions:validation.actions}));
    G('btn-techpdf-panel').click();
    for(var i=0;i<600;i++){
      var link=G('tech-report-download-link');
      if(link && !G('btn-techpdf-panel').disabled){
        var bytes=await (await fetch(link.href)).arrayBuffer();
        var header=new TextDecoder().decode(bytes.slice(0,5));
        check(header==='%PDF-'&&bytes.byteLength>5000,'Generated file is not a PDF');
        check(link.download.endsWith('_'+language+'.pdf'),'PDF filename language mismatch');
        return {language,bytes:bytes.byteLength,filename:link.download};
      }
      await pause(100);
    }
    throw Error('PDF export did not create a downloadable file: '+JSON.stringify({toast:G('toast')?.textContent,button:G('btn-techpdf-panel')?.textContent,disabled:G('btn-techpdf-panel')?.disabled,canvasReady:typeof html2canvas,pdfReady:typeof window.jspdf,downloadLink:!!G('tech-report-download-link'),fontStatus:document.fonts?.status}));
  }
  var ar=await exportAndCheck('ar',false);
  AppEquipmentDatabase.selectForProject(record.id);
  var snap=getProfessionalReportDataForReport({language:'en'}).equipmentSnapshot;
  check(snap && snap.quantity===2 && snap.totalCapacityBtuH===48000 && snap.inputPowerKw===2.66,'Linked catalogue quantity or power mismatch');
  // A catalogue-bound quantity change must not regenerate commercial items.
  var system=getProjectSystem(projectSystems[0].id);
  var systemId=system.id;
  var draft=system.quotationDraft || syncQuotationDraftFromEquipment(system);
  var equipmentLine=draft.lines.find(l=>l.key==='equipment');
  equipmentLine.unitPrice=1000;
  equipmentLine.notes='QA equipment note';
  draft.lines=draft.lines.filter(l=>l.key!=='installation');
  draft.lines.push({id:'qa-custom',key:'custom_qa',labelAr:'Custom QA',labelEn:'Custom QA',quantity:2,unitPrice:123,notes:'keep me',lockedTechnical:false,removable:true});
  draft.discount=50;
  draft.vatRate=15;
  system.quotationDraft=draft;
  var expectedCommercial=JSON.stringify(draft.lines.filter(l=>l.key!=='equipment'));
  updateProjectSystem(systemId,'qty',3);
  var changed=getProjectSystem(systemId).quotationDraft;
  check(JSON.stringify(changed.lines.filter(l=>l.key!=='equipment'))===expectedCommercial,'Changing equipment quantity modified commercial items');
  check(changed.lines.find(l=>l.key==='equipment').unitPrice===1000 && changed.lines.find(l=>l.key==='equipment').quantity===3,'Equipment price/quantity not preserved');
  check(changed.discount===50&&changed.vatRate===15,'Quote discount or VAT changed');
  check(getQuotationDraftTotals(changed).subtotal===3246,'Custom line or equipment count missing from subtotal');
  updateProjectSystem(systemId,'qty',2);
  check(getQuotationDraftTotals(getProjectSystem(systemId).quotationDraft).subtotal===2246,'Restoring quantity changed quote subtotal');
  var en=await exportAndCheck('en',true);
  // Test the actual catalogue page without changing engineering or quote data.
  var originalTotal=getQuotationDraftTotals(getProjectSystem(systemId).quotationDraft).subtotal;
  openDesktopView('equipment');
  AppEquipmentDatabase.setView('cards');
  check(G('p-equipment').classList.contains('on'),'Catalogue page did not open');
  check(G('equip-results-toolbar') && G('equip-view-switch').contains(G('equip-view-cards')),'Catalogue view switch is detached');
  var category=G('equip-type-browser').querySelector('[data-type="split"]');
  category.focus();category.click();
  check(G('equip-filter-type').value==='split' && G('equip-type-browser').querySelector('[data-type="split"]').getAttribute('aria-pressed')==='true','Catalogue category filter failed');
  check(document.activeElement.dataset.type==='split','Catalogue lost keyboard focus on category change');
  var search=G('equip-search');
  search.value='HSU-24HQ13/R32(T3DB-B)';search.dispatchEvent(new Event('input',{bubbles:true}));
  check(G('equip-results').textContent.includes('HSU-24HQ13/R32(T3DB-B)'),'Exact model search failed');
  check(G('equip-results').querySelectorAll('.equip-model-card').length===1,'Exact model filter did not narrow to one card');
  G('equip-results').querySelector('.equip-action-details').click();
  check(G('equip-detail-modal').classList.contains('on'),'Details modal failed');
  AppEquipmentDatabase.closeDetails();
  G('equip-view-table').click();
  check(G('equip-results').querySelector('.equip-table') && G('equip-view-table').getAttribute('aria-pressed')==='true','Table switch failed');
  G('equip-view-cards').click();
  G('equip-clear-filters').click();
  check(search.value==='' && G('equip-filter-type').value==='all','Clear filters failed');
  G('equip-type-browser').querySelector('[data-type="split"]').click();
  check(G('equip-results').querySelectorAll('.equip-model-card').length>1,'Expected multiple split cards');
  var boxes=G('equip-results').querySelectorAll('.equip-compare-toggle input');
  boxes[0].click();
  boxes=G('equip-results').querySelectorAll('.equip-compare-toggle input');
  boxes[1].click();
  check(G('equip-compare').querySelector('table') && !G('equip-compare').parentNode.hidden,'Comparison failed');
  // Reset comparison for preview; no project or equipment records changed.
  boxes=G('equip-results').querySelectorAll('.equip-compare-toggle input:checked');
  while(boxes.length){boxes[0].click();boxes=G('equip-results').querySelectorAll('.equip-compare-toggle input:checked');}
  check(getQuotationDraftTotals(getProjectSystem(systemId).quotationDraft).subtotal===originalTotal,'Catalogue browsing altered quote');
  var workspace=G('p-equipment').querySelector('.equipment-catalogue-workspace');
  check(workspace && workspace.scrollWidth<=workspace.clientWidth+2,'Desktop catalogue overflow');
  check(getComputedStyle(workspace).display==='grid','New catalogue workspace styles not loaded');
  return JSON.stringify({ar,en,quotationPreservation:true,equipmentUi:{category:true,search:true,details:true,table:true,clear:true,comparison:true,desktopOverflow:false}});
})()`;

async function run() {
  if (typeof WebSocket === 'undefined') {
    throw new Error('Node WebSocket global is unavailable. Use Node 22 or newer.');
  }

  const browserPath = findBrowser();
  if (!browserPath) {
    throw new Error('No supported Edge/Chrome executable was found.');
  }

  const server = createAirCalcServer({ host: HOST, port: APP_PORT });
  await new Promise((resolve) => server.listen(APP_PORT, HOST, resolve));

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'aircalc-browser-smoke-'));
  const browser = spawn(browserPath, [
    '--headless=new',
    '--window-size=1440,1000',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${profile}`,
    APP_URL
  ], { stdio: 'ignore' });

  const errors = [];
  const warnings = [];
  let status = 'failed';
  let pdfChecks = null;
  let previews = {};

  try {
    const target = await waitForTarget();
    pdfChecks = await new Promise((resolve, reject) => {
      const ws = new WebSocket(target.webSocketDebuggerUrl);
      let resultValue=null, desktopId=0, mobileSetId=0, mobileCheckId=0, mobileShotId=0;
      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error('Browser smoke test timed out.'));
      }, 180000);

      ws.onopen = () => {
        send(ws, 'Runtime.enable');
        send(ws, 'Log.enable');
        send(ws, 'Page.enable');
        send(ws, 'Page.reload', { ignoreCache: true });
        setTimeout(() => {
          send(ws, 'Runtime.evaluate', {
            expression: PDF_QA_EXPRESSION,
            awaitPromise:true,
            returnByValue: true
          });
        }, 5000);
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.method === 'Runtime.consoleAPICalled' && ['error','warning'].includes(msg.params.type)) {
          const args = (msg.params.args || []).map(arg => arg.description || arg.value || arg.type);
          console.error('Browser '+msg.params.type+':',args.join(' '));
        }
        if (msg.method === 'Runtime.exceptionThrown') {
          errors.push(msg.params.exceptionDetails.text || 'Runtime exception');
        }
        if (msg.method === 'Log.entryAdded') {
          const entry = msg.params.entry || {};
          if (entry.level === 'error' && isBlockingLogError(entry)) { errors.push(entry.text || 'Log error'); console.error('Browser resource error:',entry.text,entry.url); }
          if (entry.level === 'warning') warnings.push(entry.text || 'Log warning');
        }
        if(msg.result && msg.result.exceptionDetails){
          clearTimeout(timeout); ws.close();
          reject(new Error(msg.result.exceptionDetails.exception?.description || msg.result.exceptionDetails.text || 'PDF browser QA failed'));
          return;
        }
        if (msg.result && msg.result.result && msg.result.result.type === 'string' && !resultValue) {
          resultValue=msg.result.result.value;
          desktopId=send(ws,'Page.captureScreenshot',{format:'png',fromSurface:true});
          return;
        }
        if(desktopId && msg.id===desktopId && msg.result && msg.result.data){
          previews.desktop=msg.result.data;
          mobileSetId=send(ws,'Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
          return;
        }
        if(mobileSetId && msg.id===mobileSetId){
          setTimeout(()=>{mobileCheckId=send(ws,'Runtime.evaluate',{expression:"(function(){var p=document.getElementById('p-equipment').querySelector('.equipment-catalogue-workspace');return JSON.stringify({width:p.clientWidth,scroll:p.scrollWidth,viewport:innerWidth,columns:getComputedStyle(p).gridTemplateColumns});})()",returnByValue:true});},700);
          return;
        }
        if(mobileCheckId && msg.id===mobileCheckId && msg.result && msg.result.result){
          const mobile=JSON.parse(msg.result.result.value);
          if(mobile.scroll>mobile.width+2 || mobile.width>mobile.viewport+2){clearTimeout(timeout);ws.close();reject(new Error('Mobile catalogue overflow: '+JSON.stringify(mobile)));return;}
          const result=JSON.parse(resultValue);result.equipmentUi.mobile=mobile;resultValue=JSON.stringify(result);
          mobileShotId=send(ws,'Page.captureScreenshot',{format:'png',fromSurface:true});
          return;
        }
        if(mobileShotId && msg.id===mobileShotId && msg.result && msg.result.data){
          previews.mobile=msg.result.data;clearTimeout(timeout);ws.close();resolve(resultValue);
        }
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('WebSocket connection to browser failed.'));
      };
    });

    console.log('PDF browser smoke:',pdfChecks);
    if (errors.length) {
      console.error('Browser smoke test found errors:');
      errors.forEach((error) => console.error(`- ${error}`));
      process.exitCode = 1;
    } else {
      status = 'passed';
      console.log(`Browser smoke test passed for ${APP_URL}`);
      console.log(`Warnings: ${warnings.length}`);
    }
  } finally {
    fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    fs.writeFileSync(REPORT_PATH, JSON.stringify({
      name: 'AirCalc Pro browser smoke report',
      generatedAt: new Date().toISOString(),
      url: APP_URL,
      status,
      pdfChecks: pdfChecks ? JSON.parse(pdfChecks) : null,
      equipmentPreviews: previews,
      errors,
      warnings
    }, null, 2));
    await closeBrowser(browser);
    server.close();
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
    } catch (err) {
      console.warn(`Browser profile cleanup warning: ${err.message || err}`);
    }
  }
}

run().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
