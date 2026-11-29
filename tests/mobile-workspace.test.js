const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const code=read('js/mobile-workspace.js');
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.listeners={};this.className='';this.id='';this.textContent='';}
 appendChild(e){this.children.push(e);e.parentNode=this;return e;}
 insertBefore(e,target){this.children.splice(this.children.indexOf(target),0,e);e.parentNode=this;}
 setAttribute(k,v){this.attrs[k]=v;}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,fn){this.listeners[k]=fn;}
 querySelector(selector){return selector==='.desktop-nav-label'?this.label:null;}
 cloneNode(){return new Element(this.tagName);}
 get classList(){return {contains:name=>this.className.split(' ').includes(name)};}
}
const body=new Element('body'),app=body.appendChild(new Element('div')),topbar=app.appendChild(new Element('div'));
const routes=[['dashboard','calc'],['tech','tech'],['hist','hist'],['projects','projects'],['equipment','equipment'],['settings','settings']];
const known={};let clicks=0,scrolls=0,refresh;
for(const [route,panel] of routes){
 const source=new Element('button');source.label={textContent:route};source.click=()=>{clicks++;routes.forEach(r=>known['p-'+r[1]].className='panel');known['p-'+panel].className='panel on';};
 known['dni-'+route]=source;known['p-'+panel]=new Element('section');known['p-'+panel].className='panel';
}
known['p-calc'].className='panel on';
function find(e,id){if(e.id===id)return e;for(const child of e.children){const found=find(child,id);if(found)return found;}return null;}
const workspace=new Element('main'),sideNav=new Element('nav');
const doc={body,readyState:'complete',documentElement:{lang:'ar'},getElementById:id=>known[id]||find(body,id),createElement:tag=>new Element(tag),querySelector:s=>({'.desktop-shell':app,'.desktop-topbar':topbar,'.workspace-main':workspace,'.desktop-sidebar-nav':sideNav}[s]||null),querySelectorAll:()=>[]};
class Observer{constructor(fn){refresh=fn;}observe(){}}
const context={document:doc,MutationObserver:Observer,requestAnimationFrame:fn=>fn(),window:{scrollTo(){scrolls++;}}};
vm.runInNewContext(code,context);
const nav=doc.getElementById('app-mobile-nav');assert(nav);assert.equal(nav.children.length,6);
for(const [route] of routes){const button=doc.getElementById('mobile-nav-'+route);button.listeners.click();assert.equal(button.attrs['aria-current'],'page');assert.equal(nav.children.filter(b=>b.attrs['aria-current']==='page').length,1);}
assert.equal(clicks,6);assert.equal(scrolls,6);
doc.documentElement.lang='en';known['dni-tech'].label.textContent='Technical report';refresh();
assert.equal(nav.attrs['aria-label'],'Main navigation');assert.equal(doc.getElementById('mobile-nav-tech').children[0].textContent,'Technical report');
vm.runInNewContext(code,context);assert.equal(body.children.filter(e=>e.id==='app-mobile-nav').length,1);
const html=read('app/index.html'),css=read('mobile.css');
assert(html.includes('./mobile.css?v=20261129a'));assert(html.includes('./js/mobile-workspace.js?v=20261129a'));
assert(css.includes('@media screen and (max-width:819px)'));assert(css.includes('env(safe-area-inset-bottom)'));
assert(css.includes('font-size:16px!important'));assert(css.includes('.proj-mgr-header'));
assert(css.includes('@media print'));assert(!code.includes('localStorage'));
assert(read('sw.js').includes("'./mobile.css'"));assert(read('sw.js').includes("'./js/mobile-workspace.js'"));
console.log('Mobile routes mirror existing actions, active page/language sync, safe area and desktop/print isolation passed.');
