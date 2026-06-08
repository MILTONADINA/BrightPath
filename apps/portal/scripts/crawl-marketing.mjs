import { chromium } from '@playwright/test';
const BASE = 'http://localhost:3001';
const routes = ['/', '/contact', '/features', '/pricing', '/privacy', '/terms'];
const IGNORE = ['Download the React DevTools','[Fast Refresh]','was preloaded','hydration', 'Extra attributes from the server'];
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const report = [];
for (const route of routes) {
  const errs = [], failed = [];
  const oc = m => { if (m.type()==='error'){ const t=m.text(); if(!IGNORE.some(s=>t.includes(s))) errs.push(t.slice(0,200)); } };
  const op = e => errs.push('PAGEERROR: '+String(e).slice(0,200));
  const orf = res => { if (res.status()>=400 && !res.url().includes('favicon')) failed.push(`${res.status()} ${res.url().replace(BASE,'').slice(0,80)}`); };
  page.on('console',oc); page.on('pageerror',op); page.on('response',orf);
  let crash=false;
  try { await page.goto(BASE+route,{waitUntil:'networkidle',timeout:30000}); await page.waitForTimeout(1000); }
  catch(e){ errs.push('NAV_FAIL: '+String(e).slice(0,120)); }
  try { const b=await page.evaluate(()=>document.body.innerText||''); crash=/Application error|something went wrong|500|This page could not be found/i.test(b) && b.length<400; } catch {}
  // click nav + cta buttons/links (same-origin)
  const clicked = [];
  try {
    const links = await page.evaluate(()=>[...document.querySelectorAll('a,button')].map(e=>({t:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,30),h:e.getAttribute('href')||''})).filter(x=>x.t));
    for (const l of [...new Set(links.map(x=>x.t))].slice(0,15)) {
      try { const loc=page.getByRole('link',{name:l,exact:false}).first().or(page.getByRole('button',{name:l,exact:false}).first());
        if(await loc.count()===0) continue;
        await loc.click({timeout:2500}); await page.waitForTimeout(400);
        await page.goto(BASE+route,{waitUntil:'domcontentloaded',timeout:15000}); await page.waitForTimeout(300);
      } catch {}
    }
  } catch {}
  page.off('console',oc); page.off('pageerror',op); page.off('response',orf);
  const status = crash?'CRASH':errs.length?'ERRORS':failed.length?'API_FAIL':'ok';
  report.push({route,status,errs:[...new Set(errs)].slice(0,4),failed:[...new Set(failed)].slice(0,5)});
  console.log(`[${status}] ${route}  ${(errs[0]||failed[0]||'')}`.slice(0,140));
}
await browser.close();
console.log('\n=== MARKETING:', report.filter(r=>r.status==='ok').length,'ok /',report.length,'===');
import('fs').then(fs=>fs.writeFileSync('/tmp/marketing-report.json',JSON.stringify(report,null,2)));
