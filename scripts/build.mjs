import {readFileSync,writeFileSync,mkdirSync,rmSync,cpSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
export const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const PAGES=['index.html','uslugi/index.html','geo/index.html','kejsy/index.html'];
export function origin(raw){
 if(!/^https:\/\/[^\s\/:@?#%\\]+\/?$/iu.test(raw||''))throw Error('SITE_ORIGIN must be an HTTPS DNS origin without path, port or credentials');
 const u=new URL(raw),host=u.hostname;
 if(!host.includes('.')||host.length>253||/^\d+(\.\d+){3}$/.test(host)||!host.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(x))||/(^|\.)(local|localhost|test|invalid|example)$/.test(host)||/(^|\.)example\.(com|org|net)$/.test(host))throw Error('Use a real public DNS name');
 return u.origin;
}
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const route=p=>p==='index.html'?'/':'/'+p.replace('index.html','');
const setRobots=(h,value)=>h.replace(/<meta\b(?=[^>]*\bname="robots")[^>]*>/gi,'').replace('</head>',`<meta name="robots" content="${value}">\n</head>`);
export function render(h,p,base=''){
 h=setRobots(h,base?'index, follow':'noindex, follow');
 if(!base)return h;
 const title=h.match(/<title>([\s\S]*?)<\/title>/i)[1].trim();
 const desc=h.match(/<meta\b(?=[^>]*\bname="description")(?=[^>]*\bcontent="([^"]*)")[^>]*>/i)[1];
 const url=esc(base+route(p)),image=esc(base+'/assets/social-card.jpg');
 return h.replace('</head>',`<link rel="canonical" href="${url}">\n<meta property="og:type" content="website">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${desc}">\n<meta property="og:url" content="${url}">\n<meta property="og:image" content="${image}">\n<meta name="twitter:card" content="summary_large_image">\n</head>`)
 .replace(/href="((?:\.\.\/)?(?:uslugi\/|geo\/|kejsy\/)?index\.html)(#[^"]*)?"/g,(_,target,hash='')=>`href="${target.replace(/index\.html$/,'')||'./'}${hash}"`);
}
export function build({root=ROOT,out=join(root,'dist'),mode='preview',siteOrigin='',approved=false}={}){
 if(!['preview','production'].includes(mode))throw Error('Unknown mode');
 if(mode==='production'&&!approved)throw Error('Production requires ATELIER_RELEASE_APPROVED=1 after owner approval');
 const base=mode==='production'?origin(siteOrigin):'';
 rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
 cpSync(join(root,'assets'),join(out,'assets'),{recursive:true});
 cpSync(join(root,'deploy/social-card.jpg'),join(out,'assets/social-card.jpg'));
 for(const p of PAGES){mkdirSync(dirname(join(out,p)),{recursive:true});writeFileSync(join(out,p),render(readFileSync(join(root,p),'utf8'),p,base));}
 const error=readFileSync(join(root,'deploy/404.html'),'utf8');writeFileSync(join(out,'404.html'),error);
 writeFileSync(join(out,'robots.txt'),'User-agent: *\nAllow: /\n'+(base?`\nSitemap: ${base}/sitemap.xml\n`:''));
 if(base)writeFileSync(join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+PAGES.map(p=>`  <url><loc>${esc(base+route(p))}</loc></url>`).join('\n')+'\n</urlset>\n');
 // Inline style attributes and JS-driven style changes are part of the approved design. No inline script or third-party SDK is allowed.
 const headers="/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'\n"+(base?'\n/404.html\n  X-Robots-Tag: noindex\n':'  X-Robots-Tag: noindex\n');
 writeFileSync(join(out,'_headers'),headers);
 return {mode,pages:PAGES.length,out};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const approved=process.env.ATELIER_RELEASE_APPROVED==='1'; const arg=process.argv[2]||'--preview';
 if(!['--preview','--production','--cloudflare'].includes(arg))throw Error('Unknown command');
 const mode=arg==='--production'||(arg==='--cloudflare'&&approved&&process.env.CF_PAGES_BRANCH==='main')?'production':'preview';
 console.log(build({mode,siteOrigin:process.env.SITE_ORIGIN,approved}));
}
