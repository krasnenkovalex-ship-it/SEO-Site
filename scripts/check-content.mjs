import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {dirname,join,resolve,extname} from 'node:path';
import {ROOT,PAGES} from './build.mjs';
const read=p=>readFileSync(join(ROOT,p),'utf8');
const pages=Object.fromEntries(PAGES.map(p=>[p,read(p)]));
const titles=new Set(),descs=new Set(),errors=[];let links=0;
for(const [p,h] of Object.entries(pages)){
 assert.equal((h.match(/<h1\b/gi)||[]).length,1,p+' H1');
 const title=h.match(/<title>([\s\S]*?)<\/title>/i)?.[1].trim(),desc=h.match(/<meta\b(?=[^>]*\bname="description")(?=[^>]*\bcontent="([^"]*)")[^>]*>/i)?.[1];
 assert.ok(title&&desc,p+' metadata'); titles.add(title);descs.add(desc);
 assert.match(h,/<meta\b(?=[^>]*\bname="robots")(?=[^>]*\bcontent="noindex, follow")[^>]*>/i);
 const ids=[...h.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size,p+' duplicate id');
 for(const [,v] of h.matchAll(/\b(?:href|src)="([^"]+)"/g)){
  if(/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(v))continue;
  const [url,fragment]=v.split('#'); const path=url?resolve(ROOT,dirname(p),url.split('?')[0]):join(ROOT,p);
  links++; if(!path.startsWith(ROOT+'/')||!existsSync(path)){errors.push([p,v]);continue;}
  const target=statSync(path).isDirectory()?join(path,'index.html'):path;
  if(fragment&&extname(target)==='.html'){const t=readFileSync(target,'utf8');if(![...t.matchAll(/\sid="([^"]+)"/g)].some(m=>m[1]===decodeURIComponent(fragment)))errors.push([p,v]);}
 }
}
assert.equal(titles.size,4);assert.equal(descs.size,4);assert.deepEqual(errors,[]);
assert.equal(read('assets/semantic-registry.csv'),read('docs/atelier-r3/ATELIER-SEO-queries(1).csv'),'Original semantic registry must remain byte-preserved');
console.log(JSON.stringify({pages:4,uniqueTitles:titles.size,uniqueDescriptions:descs.size,localRefs:links,broken:errors,registry:'identical',scope:'structural; not full SEO audit'},null,2));
