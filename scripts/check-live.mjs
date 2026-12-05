// Run only against the approved live origin: SITE_ORIGIN=https://your-domain npm run test:live
import {validateOrigin} from './build.mjs';
import {createHash} from 'node:crypto';
const origin=validateOrigin(process.env.SITE_ORIGIN||'');
const failures=[];const checks=[];
async function check(name,fn){try{await fn();checks.push({name,status:'PASS'});}catch(e){failures.push(name);checks.push({name,status:'FAIL',detail:e.message});}}
const expect=(ok,msg)=>{if(!ok)throw new Error(msg);};
async function get(path,options={}){
  const res=await fetch(new URL(path,origin),{redirect:'manual',signal:AbortSignal.timeout(15000),...options});return res;
}
let home,html;
await check('Home 200; HTML; production robots and canonical',async()=>{
  home=await get('/');expect(home.status===200,`HTTP ${home.status}`);expect(home.headers.get('content-type')?.includes('text/html'),'Wrong content type');html=await home.text();
  expect(!/noindex/i.test(home.headers.get('x-robots-tag')||''),'Home header contains noindex');
  expect(/<meta name="robots" content="index, follow">/.test(html),'Production robots meta missing');
  expect((html.match(/rel="canonical"/g)||[]).length===1&&html.includes(`rel="canonical" href="${origin}/"`),'Canonical incorrect');
  expect((html.match(/<h1\b/g)||[]).length===1,'H1 count incorrect');
  expect(html.includes(`property="og:image" content="${origin}/assets/social-card.png"`),'OG image missing');
});
await check('Home CSP and security headers',async()=>{
  expect(home&&html,'Home unavailable');const csp=home.headers.get('content-security-policy')||'';
  const json=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];expect(json,'JSON-LD missing');
  expect(csp.includes(`'sha256-${createHash('sha256').update(json).digest('base64')}'`),'CSP JSON-LD hash missing');
  expect(home.headers.get('x-content-type-options')==='nosniff','nosniff missing');expect(csp.includes("frame-ancestors 'none'"),'frame-ancestors missing');
  const schema=JSON.parse(json);const prices=schema['@graph'].filter(n=>n['@type']==='Service').map(n=>n.offers.priceSpecification.minPrice);expect(prices.join(',')==='500,1500','Offer prices differ');
});
await check('robots.txt permits crawling; points to sitemap',async()=>{const res=await get('/robots.txt');expect(res.status===200,'robots HTTP '+res.status);const body=await res.text();expect(/User-agent:\s*\*/i.test(body)&&/Allow:\s*\//i.test(body),'Allow rule missing');expect(!/^Disallow:\s*\/\s*$/mi.test(body),'Global crawl block');expect(body.includes(`Sitemap: ${origin}/sitemap.xml`),'Sitemap directive wrong');});
await check('Sitemap contains only home canonical',async()=>{const res=await get('/sitemap.xml');expect(res.status===200,'sitemap HTTP '+res.status);const body=await res.text();expect((body.match(/<loc>/g)||[]).length===1&&body.includes(`<loc>${origin}/</loc>`),'Unexpected sitemap URLs');});
await check('Samples 200 and noindex',async()=>{const res=await get('/examples/');expect(res.status===200,'examples HTTP '+res.status);const body=await res.text();expect(/noindex/i.test(res.headers.get('x-robots-tag')||'')&&/name="robots" content="noindex, follow"/.test(body),'Examples not excluded');expect(body.includes('href="../#expertise"'),'Back link not clean');});
await check('404 returns HTTP 404, not soft 404',async()=>{const res=await get('/__seo_site_missing_page_84e9c3__/');expect(res.status===404,'Unexpected HTTP '+res.status);expect((await res.text()).includes('Страница не найдена'),'Custom 404 body absent');});
await check('UTM variant shares canonical',async()=>{const res=await get('/?utm_source=qa&utm_medium=test');expect(res.status===200,'UTM HTTP '+res.status);expect((await res.text()).includes(`rel="canonical" href="${origin}/"`),'UTM canonical mismatch');});
await check('HTML aliases redirect to clean URLs',async()=>{for(const [path,dest] of [['/index.html','/'],['/examples/index.html','/examples/']]){const res=await get(path);expect([301,308].includes(res.status),`${path} HTTP ${res.status}, expected permanent redirect`);const target=res.headers.get('location');expect(target&&new URL(target,origin).href===origin+dest,`${path} wrong redirect target`);}});
await check('CSS, scripts and favicon available',async()=>{for(const [path,type] of [['/assets/styles.css','text/css'],['/assets/site.js','javascript'],['/assets/analytics.js','javascript'],['/assets/favicon.svg','image/svg+xml']]){const res=await get(path);expect(res.status===200&&res.headers.get('content-type')?.includes(type),`${path} unavailable/wrong MIME`);}});
await check('OG preview image available; PNG 1200×630',async()=>{const res=await get('/assets/social-card.png');expect(res.status===200&&res.headers.get('content-type')?.includes('image/png'),'OG image HTTP/MIME');const b=Buffer.from(await res.arrayBuffer());expect(b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&b.readUInt32BE(16)===1200&&b.readUInt32BE(20)===630,'OG image wrong format or dimensions');});
console.log(JSON.stringify({origin,checks,failures:failures.length},null,2));
if(failures.length)process.exitCode=1;
