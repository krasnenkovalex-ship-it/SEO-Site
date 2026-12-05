"""Offline Chromium tests. Uses page.set_content; no external SDK or network navigation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text(encoding='utf-8')
css=(root/'assets/styles.css').read_text(encoding='utf-8')
site=(root/'assets/site.js').read_text(encoding='utf-8')
analytics=(root/'assets/analytics.js').read_text(encoding='utf-8')
def inline(src,base=None):
    src=src.replace('<link rel="stylesheet" href="assets/styles.css">','<style>'+css+'</style>').replace('<script defer src="assets/site.js"></script>','').replace('<script defer src="assets/analytics.js"></script>','').replace('<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">','')
    if base: src=src.replace('<head>','<head><base href="'+base+'">',1)
    return src.replace('</body>','<script>'+site+'</script><script>'+analytics+'</script></body>')
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox'])
    for w,h in [(320,740),(390,844),(768,1024),(900,900),(1024,900),(1440,1000)]:
        page=browser.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
        errors=[]; requests=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:requests.append(r.url))
        page.set_content(inline(html),wait_until='load')
        page.wait_for_timeout(160)
        assert page.evaluate('document.documentElement.scrollWidth')==w
        assert page.locator('.tariff').count()==2
        # Test stub APIs only, never load analytics trackers. Prevent navigation in the test harness.
        page.evaluate('''() => { window.hits=[];window.gtag=(...x)=>hits.push(['ga4',...x]);window.ym=(...x)=>hits.push(['ym',...x]);document.addEventListener('click',e=>{if(e.target.closest('a')) e.preventDefault();},true); }''')
        click=lambda selector: page.locator(selector).first.evaluate('(a)=>a.click()')
        click('#optimization .tariff-bottom a'); assert page.evaluate('hits.length')==0
        page.evaluate("seoAnalytics.configure({ga4Id:'G-TESTONLY01',metrikaId:123456789})")
        click('#promotion .tariff-bottom a'); assert page.evaluate('hits.length')==0
        page.evaluate('seoAnalytics.setConsent(true)')
        for plan in ['optimization','promotion']:
            click('#'+plan+' .tariff-bottom a')
            pair=page.evaluate('hits.slice(-2)')
            assert pair[0][0:3]==['ga4','event','seo_contact_click'] and pair[1][0:4]==['ym',123456789,'reachGoal','seo_contact_click']
            for hit in pair:
                params=hit[-1];assert params['channel']=='telegram' and params['offer']==plan and params['placement']==plan
                assert set(params)<= {'channel','placement','offer','send_to'}
        click('.hero .btn-orange'); assert page.evaluate('hits.at(-1).at(-1).offer')=='free_audit'
        click('#geo .text-link'); assert page.evaluate('hits.at(-1).at(-1).offer')=='geo'
        click('#contact a[href*="instagram"]'); assert page.evaluate('hits.at(-1)[3]')=='seo_contact_click'
        click('#expertise a[href*="instagram"]'); assert page.evaluate('hits.at(-1)[3]')=='seo_profile_click'
        click('#cases a[href*="t.me"]'); assert page.evaluate('hits.at(-1)[3]')=='seo_cases_click'
        assert not any('generate_lead' in str(x) for x in page.evaluate('hits'))
        n=page.evaluate('hits.length');page.evaluate('seoAnalytics.setConsent(false)');click('#promotion .tariff-bottom a');assert page.evaluate('hits.length')==n
        page.evaluate('seoAnalytics.setConsent(true);seoAnalytics.disable()');click('#promotion .tariff-bottom a');assert page.evaluate('hits.length')==n
        assert page.evaluate("(()=>{try{seoAnalytics.configure({ga4Id:'bad'});return false}catch{return true}})()")
        assert page.evaluate("(()=>{try{seoAnalytics.configure({metrikaId:-2});return false}catch{return true}})()")
        if w<=900:
            b=page.locator('.menu');b.click();assert b.get_attribute('aria-expanded')=='true';page.keyboard.press('Escape');assert b.get_attribute('aria-expanded')=='false'
        for selector,n_details in [('.service-list details',5),('.faq details',6)]:
            assert page.locator(selector).count()==n_details
            d=page.locator(selector).first;d.locator('summary').click();assert d.get_attribute('open') is not None;d.locator('summary').click()
        assert not errors and not requests,(errors,requests)
        results.append({'width':w,'overflow':0,'analytics_consent':'PASS','telegram_offers':'PASS','profile_vs_contact':'PASS','case_vs_contact':'PASS','no_remote_requests':True,'page_errors':len(errors)})
        page.close()
    # Test same-page anchor separately. Cross-page production origin is tested in Node VM.
    page=browser.new_page();page.set_content(inline(html));page.evaluate("window.hits=[];window.gtag=(...x)=>hits.push(x);seoAnalytics.configure({ga4Id:'G-TESTONLY01'});seoAnalytics.setConsent(true);document.addEventListener('click',e=>e.preventDefault(),true)")
    page.locator('.hero a[href="#prices"]').evaluate('(a)=>a.click()');assert page.evaluate('hits.at(-1)[1]')=='seo_tariff_click';page.close()
    browser.close()
print(json.dumps({'viewports':results,'tariff_anchor':'PASS','sample_link':'covered separately by Node VM production-origin test','mode':'offline set_content; APIs mocked'},ensure_ascii=False,indent=2))
