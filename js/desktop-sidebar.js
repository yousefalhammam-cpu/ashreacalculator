/* Modern direction-aware desktop navigation. Mobile route buttons were already cloned by mobile-workspace.js. */
(function(){
 'use strict';
 function init(){
  var shell=document.querySelector('.desktop-shell'),nav=document.querySelector('.desktop-sidebar-nav'),toggle=document.querySelector('.desktop-sidebar-toggle');
  if(!shell||!nav||!toggle)return;
  var media=window.matchMedia('(min-width:820px)'),routes=[
   ['dashboard','<rect x="5" y="2.8" width="14" height="18.4" rx="3"/><path d="M8.5 6.7h7M9 11h.01M15 11h.01M9 15h.01M15 15h.01M9 18h.01M15 18h.01" stroke-width="2.3"/>'],
   ['equipment','<rect x="2.5" y="4.5" width="19" height="12.4" rx="3"/><path d="M5.5 12.5h13M7 19h10M17.5 8.5h.01"/>'],
   ['tech','<path d="M7 3h6.5L19 8.5V20a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M13 3v6h6M8.5 13h7M8.5 16.5h7"/>'],
   ['hist','<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 7h6M9 11h6M9 15h4"/>'],
   ['projects','<path d="M3 7.5V6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 9h18"/>'],
   ['settings','<path d="M4 6h8m4 0h4M4 12h3m4 0h9M4 18h11m4 0h1"/><circle cx="14" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>']
  ];
  function svg(paths){var e=document.createElementNS('http://www.w3.org/2000/svg','svg');e.setAttribute('viewBox','0 0 24 24');e.setAttribute('aria-hidden','true');e.setAttribute('fill','none');e.setAttribute('stroke','currentColor');e.setAttribute('stroke-width','1.7');e.setAttribute('stroke-linecap','round');e.setAttribute('stroke-linejoin','round');e.innerHTML=paths;return e;}
  var applied=false,arrow;
  function decorateRoomActions(){
   if(!media.matches)return;
   var ar=document.documentElement.lang!=='en';
   document.querySelectorAll('.workspace-main .assignment-room-icon-btn').forEach(function(b){
    var existing=b.querySelector('.desktop-room-action-label');
    var action=b.getAttribute('onclick')||'';
    var info=action.includes('duplicateRec(')?{label:ar?'نسخ':'Copy',icon:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5"/>'}
     :action.includes('delRec(')?{label:ar?'حذف':'Delete',icon:'<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>'}
     :action.includes('editRec(')?{label:ar?'تعديل':'Edit',icon:'<path d="M4 16v4h4L19 9l-4-4L4 16Z"/><path d="m13 7 4 4"/>'}:null;
    if(!info)return;
    if(existing){if(existing.textContent!==info.label)existing.textContent=info.label;return;}
    var old=b.querySelector('svg');if(old)old.classList.add('original-room-action-icon');
    var glyph=svg(info.icon);glyph.classList.add('desktop-room-action-icon');
    var label=document.createElement('span');label.className='desktop-room-action-label';label.textContent=info.label;
    b.appendChild(glyph);b.appendChild(label);
   });
  }
  function sync(){
   if(!media.matches)return;
   if(!applied){
    nav.id=nav.id||'desktop-sidebar-navigation';toggle.setAttribute('aria-controls',nav.id);
    routes.forEach(function(route){var b=document.getElementById('dni-'+route[0]);if(!b)return;var wrap=b.querySelector('.desktop-nav-ico');if(wrap){var old=wrap.querySelector('svg');var icon=svg(route[1]);if(old)old.replaceWith(icon);else wrap.appendChild(icon);}nav.appendChild(b);});
    arrow=svg('<path d="m14.5 6-6 6 6 6"/><path d="M4 4v16"/>');
    var previous=toggle.querySelector('svg');if(previous)previous.replaceWith(arrow);else toggle.appendChild(arrow);
    applied=true;
   }
   var ar=document.documentElement.lang!=='en',collapsed=shell.classList.contains('sidebar-collapsed');
   var label=ar?(collapsed?'فتح القائمة':'طي القائمة'):(collapsed?'Expand sidebar':'Collapse sidebar');
   toggle.setAttribute('aria-label',label);toggle.title=label;toggle.setAttribute('aria-expanded',String(!collapsed));
   var path=arrow&&arrow.querySelector('path');
   var right=document.documentElement.dir==='rtl';
   if(path)path.setAttribute('d',(right?!collapsed:collapsed)?'m9.5 6 6 6-6 6':'m14.5 6-6 6 6 6');
   var rail=arrow&&arrow.querySelectorAll('path')[1];if(rail)rail.setAttribute('d',right?'M20 4v16':'M4 4v16');
   routes.forEach(function(route){var b=document.getElementById('dni-'+route[0]);if(!b)return;var name=b.querySelector('.desktop-nav-label');if(name){b.title=name.textContent.trim();b.setAttribute('aria-label',name.textContent.trim());}});
   decorateRoomActions();
  }
  var observer=new MutationObserver(sync);observer.observe(shell,{attributes:true,attributeFilter:['class']});observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  var workspace=document.querySelector('.workspace-main');if(workspace){var contentObserver=new MutationObserver(decorateRoomActions);contentObserver.observe(workspace,{subtree:true,childList:true});}
  if(media.addEventListener)media.addEventListener('change',sync);else media.addListener(sync);
  sync();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
