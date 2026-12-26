const assert=require('assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.join(__dirname,'..');
const engine=require('../js/core/engineering-calculation-engine');
const api=require('../js/landing-estimator');
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'data.bootstrap.js'),'utf8'),context);
const rooms=context.window.__AIRCALC_BOOT_DATA__.ROOMS;
const input={area:20,height:2.8,people:2,watts:0,room:'r_residential',installation:'split'};
const result=api.estimate(input,rooms,engine);
assert(result.ok);
const expected=engine.calculateGeneralRoom({volumeM3:56,loadFactorBtuhPerM3:rooms.r_residential.factor,peopleCount:2,deviceLoadBtuh:0});
assert.deepStrictEqual(result.calculation,expected);
assert(result.selectedBtuh>=result.calculation.totalBtuh);
assert.equal(result.type,'split');
for(const key of ['area','height','people','watts']){
 for(const invalid of [NaN,Infinity,'20',null,-1]){
  assert(!api.estimate({...input,[key]:invalid},rooms,engine).ok,key+':'+invalid);
 }
}
assert(!api.estimate({...input,people:1.2},rooms,engine).ok);
assert(!api.estimate({...input,room:'h_patient_room'},rooms,engine).ok);
assert(!api.estimate({...input,installation:'chiller'},rooms,engine).ok);
assert(!api.estimate(input,{},engine).ok);
assert(!api.estimate(input,rooms,null).ok);
for(const type of ['split','cassette','ducted']){
 for(const room of ['r_residential','r_office','r_retail']){
  const r=api.estimate({...input,area:500,height:6,people:100,watts:20000,installation:type,room},rooms,engine);
  assert(r.ok&&r.quantity>1&&r.selectedBtuh>=r.calculation.totalBtuh);
  assert.equal(r.type,type);
 }
}
assert(api.estimate({...input,watts:1000},rooms,engine).calculation.totalBtuh>result.calculation.totalBtuh);
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const code=fs.readFileSync(path.join(root,'landing.js'),'utf8');
assert(html.indexOf('id="try"')<html.indexOf('id="comparison"'));
assert(!html.includes('ابدأ الحساب الآن'));
assert(html.includes('جرّب الآن'));
assert(html.includes('جداول Excel'));
assert(!html.includes('src="./quotation.png"'));
assert(html.includes('assets/screenshots/quotation-brand-20261226.jpg'));
assert(fs.existsSync(path.join(root,'assets/screenshots/quotation-brand-20261226.jpg')));
assert(html.includes('assets/screenshots/quotation-pricing-brand-20261226.jpg'));
assert(fs.existsSync(path.join(root,'assets/screenshots/quotation-pricing-brand-20261226.jpg')));
const elements=Array.from(html.matchAll(/data-i18n="([^"]+)"[^>]*>([^<]*)</g),m=>({dataset:{i18n:m[1]},textContent:m[2]}));
const originals=elements.map(el=>el.textContent);
const controls={};
for(const [id,value] of Object.entries({'quick-area':20,'quick-height':2.8,'quick-people':2,'quick-watts':0,'quick-room':'r_residential','quick-install':'split'})){
 controls[id]={tagName:id==='quick-room'||id==='quick-install'?'SELECT':'INPUT',value:String(value),valueAsNumber:value,removeAttribute(){},setAttribute(){}};
}
let toggle;
const dom={documentElement:{},title:'',querySelectorAll(selector){return selector==='[data-i18n]'?elements:[];},getElementById(id){return controls[id]||(controls[id]={textContent:'',setAttribute(){},addEventListener(event,cb){if(id==='langToggle')toggle=cb;}});}};
vm.runInNewContext(code,{document:dom,window:{AirCalcLandingEstimator:api,AirCalcEngineering:engine,__AIRCALC_BOOT_DATA__:{ROOMS:rooms}},location:{search:''},URLSearchParams,localStorage:{getItem(){return null;},setItem(){}}});
assert.notEqual(controls['quick-load'].textContent,'—');
toggle();
assert.equal(dom.documentElement.lang,'en');
elements.forEach(el=>assert(el.textContent&&!el.textContent.includes('undefined'),el.dataset.i18n));
toggle();assert.deepEqual(elements.map(el=>el.textContent),originals);
console.log('Landing estimator uses shared engine, validates inputs, covers load and preserves bilingual values.');
