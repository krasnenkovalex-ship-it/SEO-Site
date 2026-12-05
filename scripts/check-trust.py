from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os
p=Path(__file__).resolve().parents[1]
(p/'qa').mkdir(exist_ok=True)
css=(p/'assets/styles.css').read_text()
page_html=(p/'examples/index.html').read_text().replace('<link rel="stylesheet" href="../assets/styles.css">','<style>'+css+'</style>').replace('<link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">','')
main=(p/'index.html').read_text().replace('<link rel="stylesheet" href="assets/styles.css">','<style>'+css+'</style>').replace('<script defer src="assets/site.js"></script>','').replace('</body>','<script>'+(p/'assets/site.js').read_text()+'</script></body>').replace('<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">','')
checks=[]
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox'])
 for width,height in [(320,740),(390,844),(768,1024),(900,900),(1024,900),(1440,1000)]:
  page=b.new_page(viewport={'width':width,'height':height},device_scale_factor=1,reduced_motion='reduce',java_script_enabled=False)
  page.set_content(page_html,wait_until='load')
  assert page.evaluate('document.documentElement.scrollWidth')==width,(width,'overflow')
  assert page.locator('main section.example-doc').count()==4
  assert page.locator('h1').count()==1
  for anchor in ['audit','semantic','strategy','report']:
   page.locator('nav.examples-nav a[href="#'+anchor+'"]').click()
   assert page.url.endswith('#'+anchor)
  assert page.locator('a[href="../index.html#expertise"]').count()==1
  page.evaluate('scrollTo(0,0)')
  if width in (390,1440):page.screenshot(path=str(p/'qa'/f'examples-{width}.png'),full_page=True)
  page.close()
  page=b.new_page(viewport={'width':width,'height':height},device_scale_factor=1,reduced_motion='reduce')
  page.set_content(main,wait_until='load');page.locator('.hero-proof a[href="#expertise"]').click()
  assert page.url.endswith('#expertise')
  assert page.locator('#expertise .sample-link').get_attribute('href')=='examples/index.html'
  assert page.locator('#expertise').bounding_box()['y']>=page.locator('.topbar').bounding_box()['height']-1
  if width in (390,1440):page.locator('#expertise').screenshot(path=str(p/'qa'/f'trust-{width}.png'))
  checks.append({'width':width,'examples_layout':'PASS','example_anchors':'PASS','trust_anchor':'PASS','sample_link':'PASS'})
  page.close()
 b.close()
(p/'qa'/'trust-results.json').write_text(json.dumps(checks,ensure_ascii=False,indent=2))
print(json.dumps(checks,ensure_ascii=False))
