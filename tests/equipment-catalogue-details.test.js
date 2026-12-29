const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const elements={'equip-detail-modal':{classList:{add(){},remove(){}}},'equip-detail-body':{innerHTML:''},'equip-results':{innerHTML:''}};
const data={};
const ctx={console,window:{lang:'ar'},document:{readyState:'loading',documentElement:{lang:'ar'},addEventListener(){},getElementById:id=>elements[id]||null},localStorage:{getItem:k=>data[k]||null,setItem:(k,v)=>{data[k]=v;}}};
for(const f of ['js/equipment/equipment-schema.js','js/equipment/equipment-catalogue.js','data/equipment-manufacturers.js','data/equipment-records.real.js','data/equipment-records.sample.js','data/equipment-source-evidence.js','modules/equipment-database.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx,{filename:f});
const app=ctx.window.AppEquipmentDatabase,models=['350','400','470','530','640'];
const before=JSON.stringify(app.allRecords());
for(const n of models){
 const r=app.allRecords().find(r=>r.exactModelNumber==='UAYN'+n+'AFY1A');assert(r);
 app.openDetails(r.id);let html=elements['equip-detail-body'].innerHTML;
 assert(html.includes('فتح الكتالوج (PDF)'));assert(html.includes('2026-12-29'));assert(html.includes('سعة التبريد: مطابقة'));assert(html.includes('تدفق الهواء: مطابق'));assert(html.includes('هذين الحقلين فقط'));assert(html.includes('10122025_-_Rooftop'));
 ctx.window.lang='en';app.openDetails(r.id);html=elements['equip-detail-body'].innerHTML;
 assert(html.includes('Open catalogue (PDF)'));assert(html.includes('Cooling capacity: Matched'));assert(html.includes('Airflow: Matched'));ctx.window.lang='ar';
}
const other=app.allRecords().find(r=>r.exactModelNumber==='UAYN750AFY1A');
app.openDetails(other.id);assert(!elements['equip-detail-body'].innerHTML.includes('آخر تحقق: 2026-12-29'));
assert(elements['equip-detail-body'].innerHTML.includes('فتح المصدر الرسمي'));
app.render();assert(!elements['equip-results'].innerHTML.includes('10122025_-_Rooftop'));assert(!elements['equip-results'].innerHTML.includes('كتالوجيًا'));assert(elements['equip-results'].innerHTML.includes('التفاصيل'));
assert.equal(JSON.stringify(app.allRecords()),before);
console.log('Five model-specific catalogue links and scoped checks, bilingual details, summary-card simplification, preservation of records passed.');
// The upgrade sheet must close before the bottom nav and independent dialogs.
// An unclosed overlay kept the details dialog in a display:none ancestor.
const html=fs.readFileSync(path.join(__dirname,'../app/index.html'),'utf8');
const upgrade=html.slice(html.indexOf('id="upgrade-overlay"'),html.indexOf('<!-- BOTTOM NAV -->'));
assert(/<\/div>\s*<\/div>\s*$/.test(upgrade),'Close both the upgrade sheet and overlay');
const detailMarkup=html.slice(html.indexOf('id="equip-detail-modal"'),html.indexOf('<!-- Phase 3: core foundation'));
assert(detailMarkup.includes('aria-label="Close / إغلاق"'));
