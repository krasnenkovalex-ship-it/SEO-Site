
(()=>{'use strict';
 const fit=document.getElementById('fit-panel');
 if(fit){const configs={basic:['ПОДХОДЯЩИЙ ФОРМАТ','SEO-оптимизация · от 500 BYN/мес.','Для работы с существующими страницами и устранения приоритетных проблем.','#package-basic','Посмотреть пакет'],pro:['ПОДХОДЯЩИЙ ФОРМАТ','SEO-продвижение · от 1500 BYN/мес.','Для развития семантики, структуры, контента и охвата поиска.','#package-pro','Посмотреть пакет'],unknown:['ПЕРВЫЙ ШАГ','Бесплатный первичный разбор','Разберём состояние сайта и определим приоритеты до выбора пакета.','#contact','Обсудить задачу']};
  fit.addEventListener('click',e=>{const choice=e.target.closest('[data-fit]');if(!choice)return;const data=configs[choice.dataset.fit];if(!data)return;
   fit.querySelectorAll('[data-fit]').forEach(b=>b.setAttribute('aria-pressed',String(b===choice)));
   ['fit-kicker','fit-result','fit-reason'].forEach((id,i)=>document.getElementById(id).textContent=data[i]);const link=fit.querySelector('.fit-link');link.href=data[3];link.firstChild.textContent=data[4]+' ';
   document.querySelectorAll('.price-card').forEach(c=>c.classList.toggle('fit-match','#'+c.id===data[3]));
  });
 }
 const links=[...document.querySelectorAll('.navigation a[href^="#"]')].map(a=>({a,section:document.getElementById(a.hash.slice(1))})).filter(x=>x.section);
 let pending=false;function sync(){pending=false;const offset=Math.max((document.querySelector('.header')?.getBoundingClientRect().bottom||0)+30,(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0)+4);let current=null;for(const item of links){const r=item.section.getBoundingClientRect();if(r.top<=offset)current=item;}if(scrollY+innerHeight>=document.documentElement.scrollHeight-12)current=links.at(-1);for(const item of links){if(item===current)item.a.setAttribute('aria-current','location');else item.a.removeAttribute('aria-current');}}
 function queue(){if(!pending){pending=true;requestAnimationFrame(sync)}}window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue,{passive:true});sync();
})();
