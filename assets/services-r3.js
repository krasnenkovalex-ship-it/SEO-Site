(()=>{'use strict';
 const widgets=[...document.querySelectorAll('[data-svc-tabs]')];
 for(const w of widgets){const buttons=[...w.querySelectorAll('[role="tab"]')],panes=[...w.querySelectorAll('[data-svc-pane]')];
  const activate=(index,focus=false)=>{buttons.forEach((b,i)=>{b.tabIndex=i===index?0:-1;b.setAttribute('aria-selected',String(i===index));});panes.forEach((p,i)=>p.hidden=i!==index);if(focus)buttons[index].focus();};
  buttons.forEach((b,i)=>{b.addEventListener('click',()=>activate(i));b.addEventListener('keydown',e=>{let n;switch(e.key){case'ArrowRight':case'ArrowDown':n=(i+1)%buttons.length;break;case'ArrowLeft':case'ArrowUp':n=(i+buttons.length-1)%buttons.length;break;case'Home':n=0;break;case'End':n=buttons.length-1;break;default:return}e.preventDefault();activate(n,true);});});activate(0);
 }
})();
