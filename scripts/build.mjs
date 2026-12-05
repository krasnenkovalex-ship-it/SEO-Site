import {readFileSync, writeFileSync, existsSync, mkdirSync, lstatSync, rmSync, renameSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const INPUTS = ['index.html','examples/index.html','assets/styles.css','assets/site.js','assets/analytics.js','assets/favicon.svg','deploy/404.html','deploy/social-card.b64'];
export function loadInputs(root=ROOT) {
  return Object.fromEntries(INPUTS.map(p=>[p,readFileSync(join(root,p),'utf8')]));
}
export function validateOrigin(raw,{allowFixture=false}={}) {
  if (!raw || typeof raw!=='string') throw new Error('SITE_ORIGIN is required for production; use the approved HTTPS origin.');
  // Reject syntax that URL parsing would silently normalize (paths, explicit :443,
  // credentials, escaped hostnames, whitespace, backslashes). IDN labels are checked after URL punycode conversion.
  if (!/^https:\/\/[^\s\/:@?#%\\]+\/?$/iu.test(raw)) throw new Error('SITE_ORIGIN must be an HTTPS DNS origin, with no path, port or credentials.');
  let u; try { u=new URL(raw); } catch { throw new Error('SITE_ORIGIN must be an HTTPS origin.'); }
  if (u.protocol!=='https:' || u.username || u.password || u.port || u.pathname!=='/' || u.search || u.hash || /[?#]/.test(raw)) throw new Error('SITE_ORIGIN must have HTTPS, no path, port, credentials, query or fragment.');
  const host=u.hostname;
  if (host.length>253 || !host.includes('.') || /^\d+(\.\d+){3}$/.test(host) || !host.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) throw new Error('SITE_ORIGIN requires a public DNS hostname.');
  if (!allowFixture && (/(^|\.)(localhost|local|test|invalid|example)$/.test(host) || /(^|\.)example\.(com|org|net)$/.test(host))) throw new Error('Reserved or test domain is not a production origin.');
  return u.origin;
}
const escapeHTML=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function insertHead(html,tags) {
  if ((html.match(/<\/head>/g)||[]).length!==1) throw new Error('Expected a single head');
  return html.replace('</head>',tags+'\n</head>');
}
function setRobots(html,value) {
  const re=/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/gi;
  html=html.replace(re,'');
  return insertHead(html,`<meta name="robots" content="${value}">`);
}
function absoluteGraph(html,origin) {
  const re=/<script type="application\/ld\+json">([\s\S]*?)<\/script>/;
  const match=html.match(re);if(!match)throw new Error('Missing schema');
  const graph=JSON.parse(match[1]);const base=origin+'/';
  const walk=value=>{
    if(Array.isArray(value))return value.map(walk);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,k==='@id'&&typeof v==='string'&&v.startsWith('#')?base+v:walk(v)]));
    return value;
  };
  const result=walk(graph);
  for(const node of result['@graph']) {
    if(node['@type']==='Person')node.url=base;
    if(node['@type']==='WebPage'){node.url=base;node.isPartOf={'@id':base+'#website'};}
    if(node['@type']==='Service'){
      node.url=base+(node['@id'].endsWith('#optimization-service')?'#optimization':'#promotion');
      node.offers.url=node.url;
    }
  }
  result['@graph'].push({'@type':'WebSite','@id':base+'#website',url:base,name:'Александр Красненков — SEO',inLanguage:'ru',publisher:{'@id':base+'#specialist'}});
  return html.replace(re,`<script type="application/ld+json">${JSON.stringify(result).replaceAll('<','\\u003c')}</script>`);
}
export function createRelease(inputs,{mode='preview',siteOrigin='',allowFixture=false}={}) {
  if(!['preview','production'].includes(mode))throw new Error('Unknown build mode');
  const live=mode==='production';
  const origin=live?validateOrigin(siteOrigin,{allowFixture}):'';
  let home=inputs['index.html'];
  let sample=inputs['examples/index.html'];
  if(/rel="canonical"|property="og:url"|property="og:image"/.test(home))throw new Error('Source contains deployment-specific metadata; remove it from source.');
  const png=Buffer.from(inputs['deploy/social-card.b64'].replace(/\s/g,''),'base64');
  if(png.length<1000||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||png.readUInt32BE(16)!==1200||png.readUInt32BE(20)!==630)throw new Error('Invalid 1200×630 PNG social card');
  home=setRobots(home,live?'index, follow':'noindex, follow');
  sample=setRobots(sample,'noindex, follow');
  if(live){
    const base=escapeHTML(origin+'/'), img=base+'assets/social-card.png';
    home=insertHead(home,[`<link rel="canonical" href="${base}">`,`<meta property="og:url" content="${base}">`,'<meta property="og:site_name" content="Александр Красненков — SEO">',`<meta property="og:image" content="${img}">`,'<meta property="og:image:type" content="image/png">','<meta property="og:image:width" content="1200">','<meta property="og:image:height" content="630">','<meta property="og:image:alt" content="Александр Красненков. SEO-оптимизация от 500 BYN, SEO-продвижение от 1500 BYN.">','<meta name="twitter:card" content="summary_large_image">',`<meta name="twitter:image" content="${img}">`].join('\n'));
    home=absoluteGraph(home,origin).replaceAll('href="examples/index.html"','href="examples/"');
    sample=sample.replaceAll('href="../index.html','href="../');
  }
  const json=home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const hash=createHash('sha256').update(json,'utf8').digest('base64');
  // Keep network disabled for analytics SDKs until approved integration. JSON-LD hash is rebuilt per deployment.
  const csp=`default-src 'self'; script-src 'self' 'sha256-${hash}'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`;
  let headers=`/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: ${csp}\n`;
  if(!live)headers+='  X-Robots-Tag: noindex\n';
  else {
    headers+='\n/examples\n  X-Robots-Tag: noindex\n\n/examples/*\n  X-Robots-Tag: noindex\n\n/404\n  X-Robots-Tag: noindex\n\n/404.html\n  X-Robots-Tag: noindex\n';
    if(!new URL(origin).hostname.endsWith('.pages.dev'))headers+='\nhttps://:project.pages.dev/*\n  X-Robots-Tag: noindex\n\nhttps://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex\n';
  }
  const files={'index.html':home,'examples/index.html':sample,'404.html':inputs['deploy/404.html'],'_headers':headers,'robots.txt':'User-agent: *\nAllow: /\n'+(live?`\nSitemap: ${origin}/sitemap.xml\n`:''),'assets/social-card.png':png};
  for(const p of INPUTS.filter(p=>p.startsWith('assets/')))files[p]=inputs[p];
  if(live)files['sitemap.xml']=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${escapeHTML(origin+'/')}</loc></url>\n</urlset>\n`;
  return files;
}
export function resolveMode(arg,env=process.env) {
  if(!arg||arg==='--preview')return 'preview';
  if(arg==='--production')return 'production';
  if(arg==='--cloudflare')return env.CF_PAGES_BRANCH==='main'?'production':'preview';
  throw new Error('Usage: node scripts/build.mjs --preview|--production|--cloudflare');
}
function writeRelease(files,root=ROOT){
  const dest=join(root,'dist');
  if(existsSync(dest)&&(!lstatSync(dest).isDirectory()||lstatSync(dest).isSymbolicLink()))throw new Error('dist must be a normal directory');
  const tmp=join(root,`.dist-tmp-${process.pid}`);mkdirSync(tmp,{recursive:false});
  try{
    for(const [p,v] of Object.entries(files)){const target=join(tmp,p);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,v);}
    if(existsSync(dest))rmSync(dest,{recursive:true,force:true});
    renameSync(tmp,dest);
  }finally{if(existsSync(tmp))rmSync(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const mode=resolveMode(process.argv[2]);const files=createRelease(loadInputs(),{mode,siteOrigin:process.env.SITE_ORIGIN||''});writeRelease(files);console.log(`Built ${mode}: ${Object.keys(files).length} public files in dist/`);if(mode==='preview')console.log('Preview is NOINDEX. No production canonical or sitemap.');}
  catch(error){console.error(error.message);process.exitCode=1;}
}
