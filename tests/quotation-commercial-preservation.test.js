'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
const ctx = vm.createContext({lang:'en',vatOn:true,utLabel:x=>x,makeWorkspaceId:()=> 'new-id',
  getSystemQuotationEquipmentSnapshot:system=>({quantity:system.qty,manufacturer:'QA',model:'24k',systemType:'split',actualCapacityBtuH:24000})
});
for(const name of ['buildDefaultQuotationLines','buildAutomaticQuotationDraft','getQuotationLineTotal','getQuotationDraftTotals']){
  const m = src.match(new RegExp('function '+name+'\\([^]*?\\n\\}')); assert.ok(m,name);vm.runInContext(m[0],ctx);
}
const sys={qty:2};
const initial=ctx.buildAutomaticQuotationDraft(sys);
assert.equal(initial.lines.length,11);
const equipment=initial.lines.find(l=>l.key==='equipment');
equipment.unitPrice=1000; equipment.notes='preserve equipment note';
initial.lines=initial.lines.filter(l=>l.key!=='installation');
const custom={id:'custom-1',key:'custom_1',labelAr:'custom',labelEn:'Extra charge',quantity:2,unitPrice:123,notes:'keep',lockedTechnical:false,removable:true};
initial.lines.push(custom);
initial.discount=50; initial.vatRate=15;
const before=JSON.stringify(initial.lines.filter(l=>l.key!=='equipment'));
sys.qty=3;
const changed=ctx.buildAutomaticQuotationDraft(sys,initial);
assert.equal(JSON.stringify(changed.lines.filter(l=>l.key!=='equipment')),before);
assert.equal(changed.lines.find(l=>l.key==='equipment').quantity,3);
assert.equal(changed.lines.find(l=>l.key==='equipment').unitPrice,1000);
assert.equal(changed.lines.find(l=>l.key==='equipment').notes,'preserve equipment note');
assert.ok(!changed.lines.some(l=>l.key==='installation'));
assert.equal(changed.discount,50);assert.equal(changed.vatRate,15);
assert.equal(ctx.getQuotationDraftTotals(changed).subtotal,3246);
assert.equal(ctx.getQuotationDraftTotals(changed).grand,3675.4);
assert.equal(initial.lines.find(l=>l.key==='equipment').quantity,2);
sys.qty=2;
assert.equal(ctx.getQuotationDraftTotals(ctx.buildAutomaticQuotationDraft(sys,changed)).subtotal,2246);
assert.equal(ctx.buildAutomaticQuotationDraft(sys,{lines:[]}).lines.length,1,'restore only required equipment row');
console.log('Commercial quotation preservation passed.');
