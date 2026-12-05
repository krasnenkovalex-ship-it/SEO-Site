"""Targeted offline browser checks, not a full WCAG conformance audit.
Run npm run build:preview first. No network or remote analytics SDKs are loaded.
"""
from pathlib import Path
import json, os, re
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
css = (dist / 'assets/styles.css').read_text(encoding='utf-8')
site = (dist / 'assets/site.js').read_text(encoding='utf-8')
analytics = (dist / 'assets/analytics.js').read_text(encoding='utf-8')

def inline(path):
    html = (dist / path).read_text(encoding='utf-8')
    html = re.sub(r'<link[^>]*href="[^\"]*styles\.css"[^>]*>', lambda _: '<style>'+css+'</style>', html)
    html = re.sub(r'<link[^>]*rel="icon"[^>]*>', '', html)
    scripts = []
    for name, code in [('site', site), ('analytics', analytics)]:
        pattern = r'<script defer src="[^\"]*'+name+r'\.js"></script>'
        if re.search(pattern, html):
            html = re.sub(pattern, '', html)
            scripts.append('<script>'+code+'</script>')
    return html.replace('</body>', ''.join(scripts)+'</body>')

# Sample each rendered text node's CSS foreground and composited ancestor
# background. Does not measure images, gradients, pseudo-elements or all states.
contrast = r'''()=>{
 const rgba=s=>{let a=s.match(/[\d.]+/g)?.map(Number);return a?.length>=3?[...a.slice(0,3),a.length===4?a[3]:1]:[0,0,0,0]};
 const linear=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
 const lum=c=>.2126*linear(c[0])+.7152*linear(c[1])+.0722*linear(c[2]);
 const blend=(a,b)=>a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3])).concat(1);
 const bg=e=>{let chain=[];for(let p=e;p;p=p.parentElement)chain.unshift(rgba(getComputedStyle(p).backgroundColor));return chain.reduce((c,p)=>blend(p,c),[255,255,255,1])};
 return [...document.querySelectorAll('body *')].filter(e=>!e.closest('[aria-hidden=true],script,style,svg')&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility==='visible').map(e=>{
 const s=getComputedStyle(e),b=bg(e),f=blend(rgba(s.color),b),l1=lum(f),l2=lum(b),ratio=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05),size=parseFloat(s.fontSize),large=size>=24||size>=18.67&&parseFloat(s.fontWeight)>=700;
 return {text:e.textContent.trim().slice(0,60),ratio:+ratio.toFixed(2),threshold:large?3:4.5};
 });}'''

focus = r'''()=>{
 const a=document.activeElement;
 const rects=[...a.getClientRects()];
 // Inline links can wrap: a bounding-box midpoint can fall between lines.
 const visible=rects.some(r=>[.25,.5,.75].some(fx=>[.25,.5,.75].some(fy=>{
 const x=r.left+r.width*fx,y=r.top+r.height*fy;
 if(x<0||x>=innerWidth||y<0||y>=innerHeight)return false;
 const hit=document.elementFromPoint(x,y);return hit&&(hit===a||a.contains(hit));
 })));
 return {tag:a.tagName,text:(a.innerText||a.getAttribute('aria-label')||'').trim().slice(0,60),visible};
}'''
viewports=[(320,568),(390,844),(568,320),(768,1024),(900,900),(1024,900),(1440,1000)]
results=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox'])
    for path in ['index.html','examples/index.html','404.html']:
        for w,h in viewports:
            page=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_content(inline(path),wait_until='load');page.wait_for_timeout(120)
            assert page.locator('h1').count()==1 and page.locator('main').count()==1,(path,w,'landmarks')
            assert page.evaluate('document.documentElement.scrollWidth')==w,(path,w,'overflow')
            page.evaluate('document.querySelectorAll("details").forEach(d=>d.open=true)')
            samples=page.evaluate(contrast)
            fails=[s for s in samples if s['ratio']<s['threshold']]
            assert not fails,(path,w,'contrast',fails)
            page.evaluate('document.querySelectorAll("details").forEach(d=>d.open=false);scrollTo(0,0)')
            page.wait_for_timeout(150)
            visited=[]
            for _ in range(75):
                page.keyboard.press('Tab');page.wait_for_timeout(35)
                info=page.evaluate(focus)
                if info['tag']=='BODY':break
                visited.append(info)
                assert info['visible'],(path,w,h,'focus obscured',info)
            assert visited and visited[0]['text']=='К содержанию',(path,w,'skip link',visited[:1])
            if path=='index.html' and w<=900:
                page.evaluate('scrollTo(0,0)');button=page.locator('.menu');button.click()
                assert button.get_attribute('aria-expanded')=='true'
                for link in page.locator('.navlinks a').all():
                    link.focus();link.scroll_into_view_if_needed();assert page.evaluate(focus)['visible'],(w,h,'menu link obscured')
                page.keyboard.press('Escape');assert button.get_attribute('aria-expanded')=='false'
                assert page.evaluate('document.activeElement===document.querySelector(".menu")')
            assert not errors,(path,w,errors)
            results.append({'page':path,'viewport':f'{w}x{h}','text_samples':len(samples),'tab_targets':len(visited),'status':'PASS'})
            page.close()
    b.close()
(root/'qa').mkdir(exist_ok=True)
(root/'qa'/'accessibility-results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'checks':len(results),'contrast_samples':sum(r['text_samples'] for r in results),'tab_targets':sum(r['tab_targets'] for r in results),'results':results},ensure_ascii=False,indent=2))
