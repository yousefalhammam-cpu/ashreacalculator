/* Keep the approved desktop layout while restoring the original full mobile workspace. */
(function(){
  'use strict';
  function init(){
    var room=document.querySelector('#p-calc .room-card');
    var results=document.getElementById('clarity-results-panel');
    var dimensions=document.getElementById('dim-grid');
    var volume=room&&room.querySelector('.room-volume-field');
    if(!room||!results||!dimensions||!volume)return;
    var media=window.matchMedia('(min-width:820px)');
    function layout(){
      if(media.matches){
        if(results.nextElementSibling!==room)room.parentNode.insertBefore(results,room);
        if(volume.parentNode===dimensions)dimensions.insertAdjacentElement('afterend',volume);
        volume.classList.add('row1');
      }else{
        if(room.nextElementSibling!==results)room.insertAdjacentElement('afterend',results);
        if(volume.parentNode!==dimensions)dimensions.appendChild(volume);
        volume.classList.remove('row1');
      }
      if(typeof window.syncDesktopWorkflowPlacement==='function')window.syncDesktopWorkflowPlacement();
    }
    if(media.addEventListener)media.addEventListener('change',layout);else media.addListener(layout);
    layout();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
