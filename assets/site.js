(() => {
  'use strict';
  const root = document.documentElement;
  const button = document.querySelector('.menu');
  const links = document.querySelector('#navlinks');
  const header = document.querySelector('.topbar');
  const desktop = matchMedia('(min-width: 901px)');
  if (button && links) {
    root.classList.add('js');
    button.hidden = false;
    const setMenu = (open, restoreFocus = false) => {
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      links.classList.toggle('open', open);
      if (restoreFocus) button.focus();
    };
    const isOpen = () => button.getAttribute('aria-expanded') === 'true';
    button.addEventListener('click', () => setMenu(!isOpen()));
    links.addEventListener('click', e => {
      if (!e.target.closest('a') || desktop.matches) return;
      setMenu(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && isOpen()) setMenu(false, true);
    });
    document.addEventListener('pointerdown', e => {
      if (isOpen() && !header.contains(e.target)) setMenu(false);
    });
    if (desktop.addEventListener) desktop.addEventListener('change', e => { if (e.matches) setMenu(false); });
  }

  // Direct contact remains usable without JavaScript. Only prefill a draft;
  // the visitor decides whether to send it in Telegram.
  const base = 'https://t.me/alexandr_kralex';
  document.querySelectorAll('a[href="https://t.me/alexandr_kralex"]').forEach(a => {
    let message = 'Здравствуйте! Хочу обсудить SEO для моего сайта.\nАдрес сайта: \nЗадача: ';
    if (a.closest('#optimization')) message = 'Здравствуйте! Интересует пакет SEO-оптимизации от 500 BYN.\nАдрес сайта: \nЗадача: ';
    else if (a.closest('#promotion')) message = 'Здравствуйте! Интересует пакет SEO-продвижения от 1500 BYN.\nАдрес сайта: \nЗадача: ';
    else if (a.closest('#geo')) message = 'Здравствуйте! Хочу обсудить SEO и GEO.\nАдрес сайта: \nЗадача: ';
    else if (a.closest('.hero') || a.closest('.mobile-cta') || a.closest('#contact')) message = 'Здравствуйте! Хочу бесплатный первичный разбор.\nАдрес сайта: \nЗадача: ';
    a.href = base + '?text=' + encodeURIComponent(message);
  });

  const cta = document.querySelector('.mobile-cta');
  const contact = document.querySelector('#contact .contact-actions');
  const heroAction = document.querySelector('.hero .btn-orange');
  if (cta && contact && heroAction && 'IntersectionObserver' in window) {
    const visible = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      cta.classList.toggle('is-hidden', visible.size > 0);
    }, {threshold: 0.45});
    observer.observe(contact);
    observer.observe(heroAction);
  }
})();
