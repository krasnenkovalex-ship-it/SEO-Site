"""Offline UI regression. Install playwright and Chromium; run from any directory."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, urllib.parse, os
root=Path(__file__).resolve().parents[1]
out=root/'qa'
out.mkdir(exist_ok=True)
results=[]
inline=(root/"index.html").read_text(encoding="utf-8").replace('<link rel="stylesheet" href="assets/styles.css">','<style>'+(root/"assets/styles.css").read_text(encoding="utf-8")+'</style>').replace('<script defer src="assets/site.js"></script>','').replace('</body>','<script>'+(root/"assets/site.js").read_text(encoding="utf-8")+'</script></body>').replace('<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">','')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox'])
    for width,height in [(320,740),(390,844),(768,1024),(900,900),(1024,900),(1440,1000)]:
        page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1,reduced_motion='reduce')
        errors=[];page.on('pageerror', lambda e:errors.append(str(e)))
        page.set_content(inline,wait_until='load')
        page.wait_for_timeout(250);page.screenshot(path=str(out/f'hero-{width}.png'))
        info=page.evaluate('''() => ({viewport:innerWidth,bodyWidth:document.documentElement.scrollWidth,h1:document.querySelectorAll('h1').length,plans:document.querySelectorAll('.tariff').length,nav:getComputedStyle(document.querySelector('.navlinks')).display,menu:getComputedStyle(document.querySelector('.menu')).display,visibleOverflow:[...document.querySelectorAll('main *')].filter(e=>{let r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(r.left<-.5||r.right>innerWidth+.5)}).map(e=>e.tagName+'.'+e.className).slice(0,10)})''')
        assert info['bodyWidth']==width,(width,info)
        assert not info['visibleOverflow'],(width,info)
        assert info['h1']==1 and info['plans']==2
        if width<=900:
            b=page.locator('.menu');b.click(); assert b.get_attribute('aria-expanded')=='true';assert page.locator('.navlinks').is_visible()
            page.keyboard.press('Escape'); assert b.get_attribute('aria-expanded')=='false';assert not page.locator('.navlinks').is_visible();assert page.evaluate('document.activeElement===document.querySelector(".menu")')
            b.click();page.locator('.navlinks a[href="#prices"]').click();assert b.get_attribute('aria-expanded')=='false';assert page.url.endswith('#prices')
        else: assert info['menu']=='none' and info['nav']=='flex'
        for loc in ['.service-list details','.faq details']:
            els=page.locator(loc)
            for i in range(els.count()):
                d=els.nth(i);s=d.locator('summary');s.scroll_into_view_if_needed();s.click();assert d.get_attribute('open') is not None,(width,loc,i);s.click();assert d.get_attribute('open') is None
        for plan,price in [('optimization','500'),('promotion','1500')]:
            href=page.locator('#'+plan+' .tariff-bottom a').get_attribute('href');u=urllib.parse.urlparse(href);assert u.netloc=='t.me' and price in urllib.parse.parse_qs(u.query)['text'][0]
        if width<=760:
            page.locator('#contact .contact-actions').scroll_into_view_if_needed();page.wait_for_timeout(250);assert page.locator('.mobile-cta').evaluate('(e)=>getComputedStyle(e).visibility')=='hidden'
            page.locator('#prices').scroll_into_view_if_needed();page.wait_for_timeout(250);assert page.locator('.mobile-cta').evaluate('(e)=>getComputedStyle(e).visibility')=='visible';page.evaluate('scrollTo(0,0)');page.wait_for_timeout(250);assert page.locator('.mobile-cta').evaluate('(e)=>getComputedStyle(e).visibility')=='hidden'
        summary=page.locator('.service-list summary').first
        summary.scroll_into_view_if_needed();summary.focus();page.keyboard.press('Enter')
        assert page.locator('.service-list details').first.get_attribute('open') is not None
        page.keyboard.press('Space');assert page.locator('.service-list details').first.get_attribute('open') is None
        page.evaluate('scrollTo(0,0)');page.locator('.side-price').first.click()
        assert page.url.endswith('#optimization')
        assert page.locator('#optimization').bounding_box()['y']>=page.locator('.topbar').bounding_box()['height']-1
        assert not errors,(width,errors)
        info.update({'interactive':'PASS','errors':errors});results.append(info)
        if width in (390,1440):
            page.evaluate('scrollTo(0,0)');page.screenshot(path=str(out/f'full-{width}.png'),full_page=True)
            page.locator('#prices').scroll_into_view_if_needed();page.screenshot(path=str(out/f'pricing-{width}.png'))
        page.close()
    for width in (320,390,768,1440):
        page=browser.new_page(viewport={'width':width,'height':844},java_script_enabled=False)
        page.set_content(inline);assert page.locator('.navlinks').is_visible();assert page.locator('#optimization .tariff-bottom a').get_attribute('href')=='https://t.me/alexandr_kralex'
        assert page.evaluate('document.documentElement.scrollWidth')==width,(width,'no-js overflow')
        page.locator('.service-list summary').first.click();assert page.locator('.service-list details').first.get_attribute('open') is not None
        results.append({'no_js_width':width,'pass':True});page.close()
    browser.close()
print(json.dumps(results,ensure_ascii=False,indent=2));(out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf-8")
