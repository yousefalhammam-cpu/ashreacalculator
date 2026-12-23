'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const builder=require('../js/reports/professional-report-data-builder.js');
const fixture={id:'haier-test',manufacturerName:'Haier',exactModelNumber:'QA-24',equipmentType:'split',coolingCapacityBtuH:24000,inputPowerKw:2.66,airflowNominalCfm:689,sourceReference:'Synthetic QA source',verificationStatus:'verified'};
const active={id:'project-a',unitType:'split',selectedBtu:24000,qty:2,selectionMode:'database',equipmentSnapshot:{record:fixture,selectionOption:{quantity:1,totalCapacityBtuH:24000,totalAirflowCfm:689}}};
let systems=[active]; let projectMode=true;
const ctx=vm.createContext({lang:'en',window:{},esc:x=>String(x),getDefaultSystemCapacity:()=>6000,
  isProjectHvacMode:()=>projectMode,ensureProjectSystems:()=>systems,getSelectedReportScenarioSystems:()=>systems,
  getAllowedSystemType:x=>x,normalizeQuoteSystem:x=>x, toSystemBtu:x=>Number(x),
  getInstalledEquipmentPerformance:s=>({totalCapacityBtuH:s.qty*24000,totalAirflowCfm:s.qty*689}),
  hist:[{},{}],getRoomSystemState:()=>({systems:[{unitType:'split',selectedBtu:24000,qty:1}]}),
  mapEquipmentTypeToProjectSystemType:x=>x,isProjectSystemEquipmentRecordCompatible:(type,r)=>type===r.equipmentType,
  addNormalizedSystemToCollection:(arr,s)=>arr.concat([{...s,id:'new'}]),normalizeProjectSystem:x=>x,
  projectSystems:[],setQuoteMode:()=>{projectMode=true},
  applyProjectSystemEquipmentSelection:(id,equipmentId,option)=>{ctx.binding={id,equipmentId,option};return true;}});
function loadFn(name){const m=src.match(new RegExp('function '+name+'\\([^]*?\\n\\}'));assert.ok(m,name);vm.runInContext(m[0],ctx);}
['getActiveReportEquipmentSnapshots','reportCoolingKw','reportElectricalInputValue','reportPowerDistinctionNote','renderPdfSelectedCoolingSummary','bindCatalogueEquipmentToActiveProject','updateNormalizedSystemInCollection','reportEquipmentValue','readSelectedEquipmentSnapshotForReport','renderTechReportSelectedEquipmentSnapshotSection'].forEach(loadFn);
let snap=ctx.getActiveReportEquipmentSnapshots()[0];
assert.equal(snap.selectionOption.quantity,2);
assert.equal(snap.selectionOption.totalCapacityBtuH,48000);
assert.equal(snap.selectionOption.totalAirflowCfm,1378);
assert.equal(active.equipmentSnapshot.selectionOption.quantity,1,'reading report must not mutate selection');
global.getActiveReportEquipmentSnapshots=()=>ctx.getActiveReportEquipmentSnapshots();
global.localStorage={getItem(){return JSON.stringify({record:{...fixture,exactModelNumber:'STALE'},selectionOption:{quantity:7}});}};
let report=builder.buildProfessionalReportData({language:'en'});
assert.equal(report.equipmentSnapshot.exactModelNumber,'QA-24');
assert.equal(report.equipmentSnapshot.quantity,2);
assert.equal(report.equipmentSnapshot.totalCapacityBtuH,48000);
assert.equal(report.equipmentSnapshot.inputPowerKw,2.66);
ctx.refreshProfessionalReportDataCache=()=>builder.buildProfessionalReportData({language:'en'});
let html=ctx.renderTechReportSelectedEquipmentSnapshotSection(false);
assert.match(html,/48,000 BTU\/h · 14\.07 kW/);
assert.match(html,/Total electrical input for these units only.*5\.32 kW/);
assert.match(ctx.renderPdfSelectedCoolingSummary(false,{coolingLoadBtuH:40822,selectedCapacityBtuH:48000}),/48,000 BTU\/h · 14\.07 kW cooling/);
assert.match(ctx.renderPdfSelectedCoolingSummary(true,{coolingLoadBtuH:40822,selectedCapacityBtuH:48000}),/48,000 BTU\/h · 14\.07 kW تبريد/);
systems=[active,{...active,id:'project-b',equipmentSnapshot:{record:{...fixture,exactModelNumber:'QA-24B',inputPowerKw:null},selectionOption:{quantity:1}}}];
html=ctx.renderTechReportSelectedEquipmentSnapshotSection(false);
assert.match(html,/QA-24B/); assert.match(html,/Not documented/);
systems=[];
assert.equal(builder.buildProfessionalReportData().equipmentSnapshot,null,'do not use stale global snapshot if no current model is bound');
assert.match(ctx.renderTechReportSelectedEquipmentSnapshotSection(false),/No catalogue equipment snapshot/);
systems=[active]; projectMode=true; ctx.binding=null;
ctx.bindCatalogueEquipmentToActiveProject(fixture,null);
assert.equal(ctx.binding.id,'project-a');
assert.equal(ctx.binding.option.quantity,2);
systems=[active,{...active,id:'ambiguous'}];ctx.binding=null;
assert.equal(ctx.bindCatalogueEquipmentToActiveProject(fixture,null),true);
assert.equal(ctx.binding,null,'do not guess between two compatible systems');
projectMode=false;systems=[];ctx.projectSystems=[];
ctx.bindCatalogueEquipmentToActiveProject(fixture,null);
assert.equal(ctx.binding.option.quantity,2,'preserve total selected room quantity for matching model');
const updated=ctx.updateNormalizedSystemInCollection([active],active.id,'qty',3)[0];
assert.equal(updated.selectedEquipmentOption.quantity,3);
assert.equal(updated.equipmentSnapshot.selectionOption.totalCapacityBtuH,72000);
assert.equal(updated.equipmentSnapshot.selectionOption.totalAirflowCfm,2067);
assert.ok(src.includes('var selBtu = _isBundleMode ? reqBtu : roomSystemsSelected;'));
assert.ok(src.includes('+renderPdfSelectedCoolingSummary(c.isAr'));
assert.ok(src.includes("function offerTechnicalPdfDownload"));
assert.ok(src.includes("pdf.output('blob')"));
assert.ok(src.includes("+'_'+reportLang"));
console.log('Report export integrity checks passed.');
