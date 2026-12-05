import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadInputs,createRelease,validateOrigin,resolveMode} from './build.mjs';
const src=loadInputs(),fixture='https://seo-site.example';
const live=()=>createRelease(src,{mode:'production',siteOrigin:fixture,allowFixture:true});
const preview=()=>createRelease(src,{mode:'preview'});
const mainText=h=>h.match(/<main\b[\s\S]*?<\/main>/)[0].replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const schema=h=>JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
test('production rejects missing, insecure, reserved and malformed origins',()=>{
  for(const bad of ['', 'http://my-brand.by','https://my-brand.by/path','https://my-brand.by?x=1','https://my-brand.by/#x','https://user@my-brand.by','https://my-brand.by:8443','https://localhost','https://127.0.0.1','https://example.org','https://seo-site.example'])assert.throws(()=>validateOrigin(bad),bad);
  assert.equal(validateOrigin('https://seo-site.example/',{allowFixture:true}),fixture);
});
test('preview is crawlable but not indexable; no canonical or sitemap',()=>{
  const f=preview();assert.match(f['index.html'],/name="robots" content="noindex, follow"/);assert.match(f['_headers'],/^\/\*[\s\S]*X-Robots-Tag: noindex/);assert.doesNotMatch(f['index.html'],/rel="canonical"|property="og:url"/);assert.equal(f['sitemap.xml'],undefined);assert.equal(f['robots.txt'],'User-agent: *\nAllow: /\n');
});
test('production canonical, OG, sitemap and robots agree',()=>{
  const f=live();assert.equal((f['index.html'].match(/rel="canonical"/g)||[]).length,1);assert.ok(f['index.html'].includes(`rel="canonical" href="${fixture}/"`));assert.ok(f['index.html'].includes(`property="og:url" content="${fixture}/"`));assert.ok(f['index.html'].includes(`property="og:image" content="${fixture}/assets/social-card.png"`));assert.equal((f['sitemap.xml'].match(/<loc>/g)||[]).length,1);assert.ok(f['sitemap.xml'].includes(`<loc>${fixture}/</loc>`));assert.ok(f['robots.txt'].includes(`Sitemap: ${fixture}/sitemap.xml`));assert.match(f['index.html'],/name="robots" content="index, follow"/);assert.doesNotMatch(f['_headers'].split('\n\n')[0],/X-Robots-Tag/);
});
test('sample page and 404 excluded; real 404 file; clean links',()=>{
  const f=live();for(const p of ['examples/index.html','404.html'])assert.match(f[p],/name="robots" content="noindex, follow"/);assert.match(f['index.html'],/href="examples\/"/);assert.doesNotMatch(f['examples/index.html'],/href="\.\.\/index\.html/);assert.match(f['examples/index.html'],/href="\.\.\/#expertise"/);assert.doesNotMatch(f['sitemap.xml'],/examples|404/);
});
test('schema IDs absolute; services and prices preserved',()=>{
  const g=schema(live()['index.html'])['@graph'];assert.equal(g.filter(n=>n['@type']==='Service').length,2);assert.deepEqual(g.filter(n=>n['@type']==='Service').map(n=>n.offers.priceSpecification.minPrice),[500,1500]);for(const n of g)assert.ok(n['@id'].startsWith(fixture+'/'));assert.equal(g.find(n=>n['@type']==='WebPage').url,fixture+'/');assert.equal(g.find(n=>n['@type']==='Person').url,fixture+'/');
});
test('main copy preserved in both builds; no source files leaked',()=>{
  const approved=['index.html','examples/index.html','404.html','_headers','robots.txt','sitemap.xml','assets/social-card.png','assets/styles.css','assets/site.js','assets/analytics.js','assets/favicon.svg'];for(const f of [preview(),live()]){assert.equal(mainText(f['index.html']),mainText(src['index.html']));for(const p of Object.keys(f))assert.ok(approved.includes(p),p);assert.equal((f['index.html'].match(/<h1\b/g)||[]).length,1);assert.equal((f['index.html'].match(/<article id="(?:optimization|promotion)"/g)||[]).length,2);}
});
test('OG image is PNG 1200×630; CSP allows matching JSON-LD only',()=>{
  for(const f of [preview(),live()]){const png=f['assets/social-card.png'];assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),630);const json=f['index.html'].match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];assert.ok(f['_headers'].includes(`'sha256-${createHash('sha256').update(json).digest('base64')}'`));assert.doesNotMatch(f['_headers'],/unsafe-inline|unsafe-eval/);}
});
test('custom domain prevents indexing pages.dev mirrors; pages.dev canonical not blocked',()=>{
  assert.match(live()['_headers'],/https:\/\/:project\.pages\.dev\/\*/);const f=createRelease(src,{mode:'production',siteOrigin:'https://seo-test-fixture.pages.dev'});assert.doesNotMatch(f['_headers'],/:project\.pages\.dev/);
});
test('Cloudflare branch mode fails closed for previews',()=>{
  assert.equal(resolveMode('--cloudflare',{CF_PAGES_BRANCH:'feature'}),'preview');assert.equal(resolveMode('--cloudflare',{CF_PAGES_BRANCH:'main'}),'production');assert.equal(resolveMode('--cloudflare',{}),'preview');assert.equal(resolveMode('--production',{}),'production');assert.throws(()=>resolveMode('--oops',{}));
});

test('analytics classifies internal example and tariff links on production origin',async()=>{
  const {runInNewContext}=await import('node:vm');
  const handler={};const hits=[];const window={gtag:(...args)=>hits.push(args)};
  class ElementMock{constructor(href){this.href=href;}closest(selector){return selector==='a[href]'?this:null;}}
  const document={baseURI:fixture+'/',addEventListener:(n,h)=>{handler[n]=h;}};
  runInNewContext(src['assets/analytics.js'],{window,document,location:{origin:fixture,pathname:'/'},URL,Element:ElementMock});
  const fire=href=>handler.click({target:new ElementMock(href)});
  fire(fixture+'/examples/');assert.equal(hits.length,0);
  window.seoAnalytics.configure({ga4Id:'G-TESTONLY01'});window.seoAnalytics.setConsent(true);
  fire(fixture+'/examples/');assert.equal(hits.at(-1)[1],'seo_samples_click');
  fire(fixture+'/examples/index.html');assert.equal(hits.at(-1)[1],'seo_samples_click');
  fire(fixture+'/#prices');assert.equal(hits.at(-1)[1],'seo_tariff_click');
  const n=hits.length;fire('https://other.example/examples/');assert.equal(hits.length,n);
  window.seoAnalytics.disable();fire(fixture+'/#prices');assert.equal(hits.length,n);
});

test('origin validation rejects silent normalization and malformed DNS labels',()=>{
  for(const bad of [' https://brand.by','https://brand.by ','https://brand.by:443','https://brand.by/./','https://brand.by/foo/..','https://brand.by//','https://brand.by\\','https://%62rand.by','https://foo..by','https://-foo.by','https://foo-.by','https://foo_bar.by','https://foo.by.','https://0x7f000001'])assert.throws(()=>validateOrigin(bad),bad);
  assert.equal(validateOrigin('https://Brand.by/'),'https://brand.by');
  assert.equal(validateOrigin('https://пример.бел'),'https://xn--e1afmkfd.xn--90ais');
});

// All public documents, their href/src and fragment targets are checked as a
// small static-site graph. External contacts are syntax-checked, not fetched.
test('preview and production have a complete local link and asset graph',()=>{
  for(const f of [preview(),live()]){
    const pages=[['index.html','/'],['examples/index.html','/examples/'],['404.html','/missing/nested/']];
    for(const [path,requestPath] of pages){
      const h=f[path];assert.match(h,/<html lang="ru">/);assert.equal((h.match(/<h1\b/g)||[]).length,1,path);
      const ids=[...h.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,path+' duplicate IDs');
      assert.ok(ids.includes('main'),path+' missing main landmark');
      for(const m of h.matchAll(/\b(href|src)="([^"]+)"/g)){
        const [,kind,raw]=m;const u=new URL(raw,fixture+requestPath);
        assert.equal(u.protocol,'https:',`${path}: invalid scheme ${raw}`);
        if(u.origin!==fixture){assert.equal(kind,'href',`${path}: external script/resource`);continue;}
        const requested=u.pathname;let file=requested===requestPath?path:requested==='/'?'index.html':requested.endsWith('/')?requested.slice(1)+'index.html':requested.slice(1);
        assert.ok(Object.hasOwn(f,file),`${path}: missing local target ${raw} -> ${file}`);
        if(u.hash){assert.equal(typeof f[file],'string',raw);const target=decodeURIComponent(u.hash.slice(1));assert.ok([...f[file].matchAll(/\bid="([^"]+)"/g)].some(m=>m[1]===target),`${path}: missing fragment ${raw}`);}
      }
    }
    assert.ok(f['assets/social-card.png'].length>1000);
  }
});
