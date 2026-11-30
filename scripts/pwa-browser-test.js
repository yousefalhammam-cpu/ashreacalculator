'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {createAirCalcServer} = require('../local-static-server');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const port = 5516, debugPort = 9227;
const url = 'http://127.0.0.1:' + port + '/app/index.html?pwa-test=1';
const output = path.join(__dirname, '../dist');
function json(url) {
  return new Promise((resolve,reject)=>http.get(url,res=>{
    let body='';res.on('data',chunk=>body+=chunk);res.on('end',()=>{try{resolve(JSON.parse(body));}catch(e){reject(e);}});
  }).on('error',reject));
}
async function run() {
  const executable = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(fs.existsSync);
  assert(executable,'Chromium browser required');
  const server = createAirCalcServer({host:'127.0.0.1',port});
  await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
  const browser = spawn(executable,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port='+debugPort,
    '--user-data-dir='+fs.mkdtempSync(path.join(os.tmpdir(),'aircalc-pwa-')),url],{stdio:'ignore'});
  let ws, id=0;
  const pending=new Map(), checks=[];
  try {
    let target;
    for(let i=0;i<60;i++){try{target=(await json('http://127.0.0.1:'+debugPort+'/json')).find(t=>t.url.includes('/app/index.html'));if(target)break;}catch(_){}await sleep(250);}
    assert(target,'Browser target unavailable');
    ws=new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
    ws.onmessage=event=>{const msg=JSON.parse(event.data);if(pending.has(msg.id)){const task=pending.get(msg.id);pending.delete(msg.id);clearTimeout(task.timer);msg.error?task.reject(Error(msg.error.message)):task.resolve(msg.result);}};
    function cdp(method,params={}) {
      return new Promise((resolve,reject)=>{const key=++id;const timer=setTimeout(()=>{pending.delete(key);reject(Error(method+' timeout'));},30000);pending.set(key,{resolve,reject,timer});ws.send(JSON.stringify({id:key,method,params}));});
    }
    async function evaluate(expression) {
      const result=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
      if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    }
    await cdp('Page.enable');await cdp('Network.enable');
    let ready=false;
    for(let i=0;i<120;i++){ready=await evaluate("document.querySelector('#pwa-settings')?.dataset.offlineReady === 'true'");if(ready)break;await sleep(500);}
    assert(ready,'Offline precache did not complete');checks.push('Service worker installed and core export cache ready');
    const calculation = "AirCalcEngineering.calculateGeneralRoom({volumeM3:56,loadFactorBtuhPerM3:350,insulationMultiplier:1,peopleCount:2})";
    const onlineResult = await evaluate(calculation);
    assert.equal(onlineResult.ok,true);
    await evaluate("localStorage.setItem('pwa-offline-probe','saved-before-offline')");
    await cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await cdp('Page.reload');
    await sleep(2500);
    assert(await evaluate("!!document.querySelector('#pwa-settings') && navigator.onLine === false"),'App must reopen offline');
    assert.equal(await evaluate("localStorage.getItem('pwa-offline-probe')"),'saved-before-offline');
    checks.push('Application reloads in Chromium offline mode; local storage retained');
    assert.deepEqual(await evaluate(calculation),onlineResult);
    checks.push('Shared room calculation produces identical results online and offline');
    const exports=await evaluate("(async()=>{for(const src of ['./assets/vendor/html2canvas-1.4.1.min.js','./assets/vendor/jspdf-2.5.1.umd.min.js','./assets/vendor/xlsx-0.18.5.full.min.js']){await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error(src));document.head.append(s);});}const pdf=new jspdf.jsPDF();pdf.text('AirCalc offline',10,10);const sheet=XLSX.utils.book_new();XLSX.utils.book_append_sheet(sheet,XLSX.utils.aoa_to_sheet([['AirCalc',24]]),'Test');return {pdf:pdf.output('arraybuffer').byteLength,xlsx:XLSX.write(sheet,{type:'array',bookType:'xlsx'}).byteLength,canvas:typeof html2canvas};})()");
    assert(exports.pdf>1000 && exports.xlsx>1000 && exports.canvas==='function');checks.push('Local PDF and Excel libraries load and generate files offline');
    await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await evaluate("document.getElementById('mobile-nav-settings').click()");
    await sleep(500);
    await evaluate("document.getElementById('pwa-settings').scrollIntoView({block:'center'})");
    const dimensions=await evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth,ready:document.querySelector('#pwa-settings').dataset.offlineReady})");
    assert(dimensions.scroll<=dimensions.width+2,'Mobile overflow');
    assert.equal(dimensions.ready,'true');checks.push('Mobile 390px settings fit without horizontal page overflow');
    fs.mkdirSync(output,{recursive:true});
    const screenshot=await cdp('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(path.join(output,'pwa-offline-mobile.png'),Buffer.from(screenshot.data,'base64'));
    fs.writeFileSync(path.join(output,'pwa-browser-report.json'),JSON.stringify({status:'passed',checks,exports,dimensions},null,2));
    console.log(JSON.stringify({status:'passed',checks,exports,dimensions},null,2));
  } finally {
    if(ws)ws.close();
    browser.kill();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
