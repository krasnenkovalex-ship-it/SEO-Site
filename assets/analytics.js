(() => {
  'use strict';
  // No remote SDK, storage, personal data or collection before explicit consent.
  // The approved CMP/owner integration must initialize the SDK and call configure + setConsent.
  let settings = {ga4Id: null, metrikaId: null};
  let consent = false;
  const api = Object.freeze({
    configure({ga4Id = null, metrikaId = null} = {}) {
      if (ga4Id !== null && (typeof ga4Id !== 'string' || !/^G-[A-Z0-9]{6,20}$/.test(ga4Id))) throw new Error('Invalid GA4 ID');
      if (metrikaId !== null && (!Number.isSafeInteger(metrikaId) || metrikaId <= 0)) throw new Error('Invalid Metrika ID');
      settings = {ga4Id, metrikaId};
      consent = false;
    },
    setConsent(granted) { consent = granted === true; },
    disable() { consent = false; settings = {ga4Id: null, metrikaId: null}; }
  });
  Object.defineProperty(window, 'seoAnalytics', {value: api, configurable: false, writable: false});
  const place = a => a.closest('#optimization') ? 'optimization' : a.closest('#promotion') ? 'promotion' : a.closest('#geo') ? 'geo' : a.closest('.mobile-cta') ? 'mobile_cta' : a.closest('.hero') ? 'hero' : a.closest('#contact') ? 'contact' : a.closest('#expertise') ? 'expertise' : a.closest('#cases') ? 'cases' : a.closest('.topbar') ? 'header' : a.closest('.examples-page') ? 'samples' : 'other';
  function classify(a) {
    let url;
    try { url = new URL(a.href, document.baseURI); } catch { return null; }
    const placement = place(a);
    if (url.protocol === 'https:' && url.hostname === 't.me' && /^\/alexandr_kralex\/?$/i.test(url.pathname)) {
      const offer = ['optimization','promotion','geo'].includes(placement) ? placement : ['hero','mobile_cta','contact'].includes(placement) ? 'free_audit' : 'general';
      return ['seo_contact_click', {channel:'telegram', placement, offer}];
    }
    if (url.protocol === 'https:' && ['www.instagram.com','instagram.com'].includes(url.hostname) && /^\/alexandr_krasnenkov_seo\/?$/i.test(url.pathname)) {
      return [placement === 'contact' ? 'seo_contact_click' : 'seo_profile_click', {channel:'instagram', placement, offer: placement === 'contact' ? 'free_audit' : 'general'}];
    }
    if (url.protocol === 'https:' && url.hostname === 't.me' && url.pathname === '/+nQ9EAuX3GTliNThi') return ['seo_cases_click', {channel:'telegram', placement, offer:'general'}];
    if (url.origin === location.origin && /\/examples(?:\/index\.html|\/)?$/.test(url.pathname)) return ['seo_samples_click', {channel:'site', placement, offer:'general'}];
    if (url.origin === location.origin && url.pathname === location.pathname && ['#prices','#optimization','#promotion'].includes(url.hash)) return ['seo_tariff_click', {channel:'site', placement, offer:url.hash.slice(1)}];
    return null;
  }
  document.addEventListener('click', event => {
    if (!consent || (!settings.ga4Id && !settings.metrikaId)) return;
    const a = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!a) return;
    const hit = classify(a);
    if (!hit) return;
    const [name, params] = hit;
    // Do not delay navigation or treat this click as a submitted lead.
    try { if (settings.ga4Id && typeof window.gtag === 'function') window.gtag('event',name,{...params,send_to:settings.ga4Id}); } catch { /* analytics cannot break the CTA */ }
    try { if (settings.metrikaId && typeof window.ym === 'function') window.ym(settings.metrikaId,'reachGoal',name,{...params}); } catch { /* same */ }
  }, {passive:true});
})();
