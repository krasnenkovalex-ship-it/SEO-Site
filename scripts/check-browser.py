"""Offline smoke checks on exact static file contents; real navigation checked separately on deployed host."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64, json, mimetypes, os, re
root=Path(__file__).resolve().parents[1]
paths=['index.html','uslugi/index.html','geo/index.html','kejsy/index.html']
results=[]
def inline(path):
    f=root/path; h=f.read_text(encoding='utf-8')
    def css(m): return '<style>'+ (f.parent/m[1]).read_text(encoding='utf8')+'</style>'
    def js(m): return '<script>'+ (f.parent/m[1]).read_text(encoding='utf8').replace('</script','<\\/script')+'</script>'
    h=re.sub(r'<link\b[^>]*href="([^"]+\.css)"[^>]*>',css,h)
    scripts=[]
    def collect(m): scripts.append(js(m)); return ''
    h=re.sub(r'<script\b[^>]*src="([^"]+\.js)"[^>]*>\s*</script>',collect,h)
    h=h.replace('</body>',''.join(scripts)+'</body>')
    def asset(m):
        p=f.parent/m[2];mime=mimetypes.guess_type(p.name)[0] or 'application/octet-stream';return m[1]+'="data:'+mime+';base64,'+base64.b64encode(p.read_bytes()).decode()+'"'
    return re.sub(r'(src|href)="([^"#]+\.(?:webp|png|jpg|svg))"',asset,h)
with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox'])
    for width in (320,390,768,1024,1440,1920):
        for path in paths:
            page=b.new_page(viewport={'width':width,'height':900},reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_content(inline(path),wait_until='load');page.wait_for_timeout(100)
            assert page.locator('h1').count()==1,(width,path,'H1')
            assert page.evaluate('document.documentElement.scrollWidth')==width,(width,path,'overflow')
            assert not errors,(width,path,errors)
            results.append({'width':width,'path':path,'pass':True,'mode':'offline inlined files'})
            page.close()
    b.close()
(root/'qa').mkdir(exist_ok=True);(root/'qa'/'repo-browser.json').write_text(json.dumps(results,indent=2),encoding='utf8');print(json.dumps(results,indent=2))
