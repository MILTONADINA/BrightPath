// Authenticated full-portal crawler: logs in once, visits every route, and
// records per-page console errors, ErrorBoundary crashes, 404s, and failed
// backend (localhost:3000) requests. Run: node scripts/crawl-pages.mjs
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

// Benign console noise to ignore (dev-only React/vite warnings, not real bugs).
const IGNORE = [
  'forwardRef render functions accept exactly two parameters',
  'Unknown event handler property',
  'Download the React DevTools',
  'React Router Future Flag',
  'was preloaded using link preload but not used',
  '[vite]',
];

function fillParams(route) {
  let r = route
    .replace(/:studentId\??/g, IDS.student)
    .replace(/:classSectionId\??/g, IDS.class)
    .replace(/:sectionId\??/g, IDS.class)
    .replace(/:classId\??/g, IDS.class)
    .replace(/:subjectId\??/g, IDS.subject)
    .replace(/:id\??/g, IDS.student)
    .replace(/:[A-Za-z]+\?/g, '') // drop remaining OPTIONAL params
    .replace(/:[A-Za-z]+/g, IDS.student); // substitute remaining required params
  return r.replace(/\/+$/, '') || '/';
}

const routes = [...new Set(
  fs.readFileSync('./.crawl-routes.txt', 'utf8').split('\n').map((s) => s.trim()).filter(Boolean),
)];

const report = [];

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage();

// ---- login ----
await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
await page.getByRole('textbox', { name: 'Email or Username' }).fill(EMAIL);
await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.waitForURL(/\/(admin|dashboard|owner|platform)/, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1500);
console.log('logged in:', page.url());

for (const route of routes) {
  const url = fillParams(route);
  const errors = [];
  const failedApis = [];
  const onConsole = (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (IGNORE.some((s) => t.includes(s))) return;
    errors.push(t.slice(0, 300));
  };
  const onResponse = (res) => {
    const u = res.url();
    if (u.includes('localhost:3000') && res.status() >= 400) {
      failedApis.push(`${res.status()} ${res.request().method()} ${u.replace('http://localhost:3000', '')}`);
    }
  };
  page.on('console', onConsole);
  page.on('response', onResponse);
  let navOk = true;
  try {
    await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(1800); // let queries fire + render
  } catch (e) {
    navOk = false;
    errors.push('NAV_FAIL: ' + String(e).slice(0, 150));
  }
  // page-level signals
  let crashed = false, notFound = false, bodyLen = 0;
  try {
    const body = await page.evaluate(() => document.body.innerText || '');
    bodyLen = body.length;
    crashed = /Something went wrong|CRITICAL ERROR|We hit a snag|Application error|reload the page/i.test(body) &&
              !/dashboard/i.test(page.url());
    notFound = /404|Page not found|doesn't exist or has been moved/i.test(body);
  } catch {}
  page.off('console', onConsole);
  page.off('response', onResponse);

  const status = crashed ? 'CRASH' : notFound ? '404' : errors.length ? 'ERRORS' : failedApis.length ? 'API_FAIL' : 'ok';
  report.push({ route, url, status, errors: errors.slice(0, 4), failedApis: [...new Set(failedApis)].slice(0, 6), bodyLen });
  if (status !== 'ok') console.log(`[${status}] ${route}  ${failedApis[0] || errors[0] || ''}`.slice(0, 160));
}

await browser.close();
fs.writeFileSync('./.crawl-report.json', JSON.stringify(report, null, 2));
const by = (s) => report.filter((r) => r.status === s).length;
console.log(`\n=== CRAWL DONE: ${report.length} routes ===`);
console.log(`ok:${by('ok')} CRASH:${by('CRASH')} 404:${by('404')} ERRORS:${by('ERRORS')} API_FAIL:${by('API_FAIL')}`);
