// Diagnostic re-crawl of the broken routes: captures EVERY failed network
// request (any host, status>=400) + failed fetches + the crash error, per route.
import { chromium } from '@playwright/test';
import fs from 'fs';
import { resolveCrawlConfig } from './crawl-config.mjs';

// Target and account come from the environment (crawl-config.mjs): BRIGHTPATH_CRAWL_EMAIL and
// BRIGHTPATH_CRAWL_PASSWORD are required and the target defaults to the loopback portal.
// A credential never lives in this file (INV-SEC-045).
const { baseUrl: BASE, email: EMAIL, password: PASSWORD } = resolveCrawlConfig();
const IDS = {
  student: '74231011-be41-49ba-b58d-4c8cf33378a2',
  class: '4f114e32-0b7a-48c3-baef-b812379914ee',
  subject: '7a70cb33-faff-4b67-a51b-fdde777b97d0',
};
function fillParams(route) {
  return route
    .replace(/:studentId\??/g, IDS.student).replace(/:classSectionId\??/g, IDS.class)
    .replace(/:sectionId\??/g, IDS.class).replace(/:classId\??/g, IDS.class)
    .replace(/:subjectId\??/g, IDS.subject).replace(/:id\??/g, IDS.student)
    .replace(/:[A-Za-z]+\?/g, '').replace(/:[A-Za-z]+/g, IDS.student)
    .replace(/\/+$/, '') || '/';
}
const host = (u) => { try { return new URL(u).host; } catch { return '?'; } };
const routes = fs.readFileSync('./.broken-routes.txt', 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
await page.getByRole('textbox', { name: 'Email or Username' }).fill(EMAIL);
await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.waitForURL(/\/(admin|dashboard)/, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1500);

const out = [];
for (const route of routes) {
  const url = fillParams(route);
  const failed = [];
  const crash = [];
  const onResp = (res) => { if (res.status() >= 400) failed.push(`${res.status()} ${res.request().method()} ${host(res.url())}${new URL(res.url()).pathname}`); };
  const onFail = (req) => failed.push(`FETCHFAIL ${req.method()} ${host(req.url())}${(()=>{try{return new URL(req.url()).pathname}catch{return ''}})()}`);
  const onErr = (m) => { if (m.type() === 'error' && /TypeError|is not a function|undefined|Cannot read/.test(m.text())) crash.push(m.text().slice(0, 140)); };
  page.on('response', onResp); page.on('requestfailed', onFail); page.on('console', onErr);
  try { await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded', timeout: 20000 }); await page.waitForTimeout(2000); } catch {}
  page.off('response', onResp); page.off('requestfailed', onFail); page.off('console', onErr);
  out.push({ route, failed: [...new Set(failed)].slice(0, 8), crash: [...new Set(crash)].slice(0, 2) });
}
await browser.close();
fs.writeFileSync('./.diagnose-report.json', JSON.stringify(out, null, 2));
console.log('diagnosed', out.length, 'routes');
