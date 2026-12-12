(()=>{'use strict';
 const tabs=Array.from(document.querySelectorAll('#ai .ai-tabs [role="tab"]'));
 if(!tabs.length)return;
 const panes=Array.from(document.querySelectorAll('#ai [data-ai-pane]'));
 function select(i,focus=false){tabs.forEach((b,j)=>{b.setAttribute('aria-selected',String(i===j));b.tabIndex=i===j?0:-1});panes.forEach(p=>p.hidden=p.dataset.aiPane!==tabs[i].dataset.ai);if(focus)tabs[i].focus();}
 tabs.forEach((b,i)=>{b.addEventListener('click',()=>select(i));b.addEventListener('keydown',e=>{let n;switch(e.key){case'ArrowRight':case'ArrowDown':n=(i+1)%tabs.length;break;case'ArrowLeft':case'ArrowUp':n=(i+tabs.length-1)%tabs.length;break;case'Home':n=0;break;case'End':n=tabs.length-1;break;default:return;}e.preventDefault();select(n,true);});});select(0);
})();
