// Run from repository root: node scripts/check-content.mjs
import {readFileSync} from 'node:fs';
function audit(html,termCSV,keywordCSV){
  const parseCSV=s=>s.trim().split(/\r?\n/).slice(1).map(l=>l.split('";"').map(x=>x.replace(/^"|"$/g,"").replaceAll('""','"')));
  const clean=s=>s.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().toLowerCase();
  const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const count=(t,p)=>[...t.matchAll(new RegExp("(?<![\\p{L}\\p{N}])(?:"+p+")(?![\\p{L}\\p{N}])","gu"))].length;
  const main=html.match(/<main\b[\s\S]*?<\/main>/)[0], body=clean(main);
  const words=body.match(/[\p{L}\p{N}]+/gu)||[];
  const anchors={
    "сайт":/^(сайт|сайта|сайту|сайтом|сайте|сайты|сайтов|сайтам|сайтами|сайтах)$/,
    "seo":/^seo$/,
    "продвижение":/^продвижени(?:е|я|ю|ем|и)$/,
    "оптимизация":/^оптимизаци(?:я|и|ю|ей|ею)$/,
    "geo":/^geo$/
  };
  const density=Object.entries(anchors).map(([lemma,p])=>{const n=words.filter(w=>p.test(w)).length;return {lemma,n,pct:100*n/words.length}});
  const sections=[...main.matchAll(/<section\b[^>]*data-chunk="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)].map(m=>({id:m[1],text:clean(m[2]),words:(clean(m[2]).match(/[\p{L}\p{N}]+/gu)||[]).length}));
  const primary=parseCSV(keywordCSV).filter(r=>r[11]==="user").map(r=>{
    const [id,original]=r;
    const exact=count(body,esc(original.toLowerCase()));
    const nearForm=r[21],near=nearForm?count(body,esc(nearForm.toLowerCase())):null;
    const okExact=exact>=Number(r[18])&&exact<=Number(r[20]);
    const okNear=near===null||near>=Number(r[22])&&near<=Number(r[23]);
    return {id,original,exact,exactRange:r[18]+"–"+r[20],nearForm,near,nearRange:nearForm?r[22]+"–"+r[23]:"—",status:okExact&&okNear?"PASS_PLAN":"FAIL",locations:sections.map(s=>[s.id,count(s.text,esc((nearForm||original).toLowerCase()))]).filter(x=>x[1]).map(x=>x.join(":")).join(",")}
  });
  const forms={
    L001:"поисков(?:ый|ого|ому|ым|ом) спрос(?:а|у|ом|е)?",L002:"поисков(?:ая|ой|ую|ою) выдач(?:а|и|е|у|ей|ою)",L003:"анализ(?:а|у|ом|е)? конкурентов",L005:"поисков(?:ые|ых|ым|ыми) запрос(?:ы|ов|ам|ами|ах)",L006:"семантическ(?:ое|ого|ому|им|ом) ядр(?:о|а|у|ом|е)",L009:"посадочн(?:ые|ых|ым|ыми) страниц(?:ы|ам|ами|ах)?",L010:"структур(?:а|ы|е|у|ой|ою) сайта",L013:"индексаци(?:я|и|ю|ей|ею)",L017:"дубл(?:и|ей|ям|ями|ях) страниц",L022:"коммерческ(?:ие|их|им|ими) фактор(?:ы|ов|ам|ами|ах)",L024:"экспертност(?:ь|и|ью)",L029:"внутренн(?:яя|ей|юю|ею) перелинковк(?:а|и|е|у|ой|ою)",L030:"техническ(?:ое|ого|ому|им|ом|ие|их|ими) задани(?:е|я|ю|ем|и|й|ям|ями|ях)",L031:"контрол(?:ь|я|ю|ем|е) внедрения",L032:"отч[её]т(?:а|у|ом|е)? по позициям",L035:"яндекс вебмастер(?:а|у|ом|е)?",L036:"яндекс метрик(?:а|и|е|у|ой|ою)",L043:"нейросет(?:ь|и|ью|ей|ям|ями|ях)",L044:"ai-поиск(?:а|у|ом|е)?",L045:"генеративн(?:ые|ых|ым|ыми) ответ(?:ы|ов|ам|ами|ах)",L046:"цитировани(?:е|я|ю|ем|и)",L047:"упоминани(?:я|й|ям|ями|ях|е) бренда",L048:"каннибализаци(?:я|и|ю|ей|ею)",L049:"интернет-магазин(?:а|у|ом|е|ы|ов|ам|ами|ах)?",L050:"сайт(?:а|у|ом|е|ы|ов|ам|ами|ах)? услуг",L051:"бесплатн(?:ый|ого|ому|ым|ом) (?:первичный )?разбор(?:а|у|ом|е)?",L052:"ежемесячн(?:ый|ого|ому|ым|ом) отч[её]т(?:а|у|ом|е)?"
  };
  const terms=parseCSV(termCSV).map(t=>{
    const [id,q,type,priority,zone,min,max]=t;
    const pattern=forms[id]||esc(q.toLowerCase()), literal=count(body,esc(q.toLowerCase())),actual=count(body,pattern);
    const locations=sections.map(s=>[s.id,count(s.text,pattern)]).filter(x=>x[1]);
    const outside=locations.filter(x=>!zone.split(",").includes(x[0])).map(x=>x[0]);
    return {id,q,priority,min:+min,max:+max,literal,actual,locations:locations.map(x=>x.join(":")).join(","),outside,status:actual>=+min&&actual<=+max?"PASS":"FAIL"}
  });
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  const links=[...html.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
  const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const planPrices=schema["@graph"].filter(x=>x["@type"]==="Service").map(s=>[s.name,s.offers.priceSpecification.minPrice,s.offers.priceSpecification.priceCurrency]);
  const checks={
    mainWordCount:words.length,wordBudgetPass:words.length>=850&&words.length<=1200,
    density,primaryDensityPass:density[0].pct>=3.8&&density[0].pct<=4.2,
    primary,terms,termTotals:Object.fromEntries(["MUST","SHOULD","OPTIONAL","EXCLUDE"].map(p=>[p,{count:terms.filter(t=>t.priority===p).length,pass:terms.filter(t=>t.priority===p&&t.status==="PASS").length}])),
    sections:sections.map(({id,words})=>[id,words]),h1:(main.match(/<h1\b/g)||[]).length,h2:(main.match(/<h2\b/g)||[]).length,h3:(main.match(/<h3\b/g)||[]).length,
    faqCount:(main.match(/<div class="faq">([\s\S]*?)<\/div><\/div><\/section>/)||[])[1]?.match(/<details>/g)?.length??0,
    serviceCount:(main.match(/<div class="service-list">([\s\S]*?)<\/div><a class="text-link"/)||[])[1]?.match(/<details>/g)?.length??0,
    duplicateIds:ids.filter((x,i)=>ids.indexOf(x)!==i),brokenAnchors:links.filter(x=>!ids.includes(x)),
    assets:[...html.matchAll(/(?:href|src)="(assets\/[^"]+)"/g)].map(m=>m[1]),
    planPrices,title:html.match(/<title>(.*?)<\/title>/)?.[1],description:html.match(/<meta name="description" content="([^"]+)"/)?.[1],
    priceCards:(main.match(/<article id="(?:optimization|promotion)"/g)||[]).length,
    externalContacts:[...new Set([...html.matchAll(/href="(https:\/\/(?:t\.me|www\.instagram\.com)[^"]+)"/g)].map(m=>m[1]))],
  };
  return checks
}
const read = path => readFileSync(path,'utf8');
const checks = audit(read('index.html'),read('docs/terms-v2.csv'),read('docs/semantic-core-v2.csv'));
console.log(JSON.stringify(checks,null,2));
if (!checks.wordBudgetPass || !checks.primaryDensityPass || checks.primary.some(x=>x.status==='FAIL') || checks.terms.some(x=>x.status==='FAIL') || checks.brokenAnchors.length || checks.duplicateIds.length || checks.priceCards!==2 || checks.h1!==1 || checks.serviceCount!==5 || checks.faqCount!==6) process.exitCode=1;
