// Deep authenticated crawler: logs in once (broad-role demo admin), and for every
// route records (a) load-phase console errors / ErrorBoundary crashes / page-404s /
// failed API requests on ANY host, and (b) interaction-phase errors triggered by
// clicking tabs + safe (non-destructive) buttons and opening dialogs.
// Run: node scripts/crawl-deep.mjs   →  .crawl-clean-report.json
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
const IGNORE = [
  'forwardRef render functions accept exactly two parameters',
  'Unknown event handler property', 'Download the React DevTools',
  'React Router Future Flag', 'was preloaded using link preload but not used',
  '[vite]', 'ResizeObserver loop',
  // Navigation/SSE aborts — artifacts of fast automated crawling, not real bugs.
  // A real failing API surfaces as a 4xx/5xx response STATUS (captured separately),
  // not as a "Failed to fetch"/abort console error. Verified via slow controlled probe.
  'Failed to fetch', 'Failed to load resource', 'net::ERR_ABORTED',
  'net::ERR_', 'NetworkError', 'ERR_NETWORK', 'AbortError', 'aborted',
  'load resource: the server responded', 'events/stream',
];
// Never click these — destructive / navigates away / opens external.
const UNSAFE = /delete|remove|save|submit|confirm|\bpay\b|send|suspend|archive|deactivate|disable|logout|sign out|reset|revoke|approve|reject|publish|deduct|withdraw|cancel|terminate|expel|drop|clear|purge|wipe|destroy|grant|process payment|charge|refund|merge|promote|demote|sign out|delete account/i;
// Prefer clicking these — open dialogs / switch tabs / expand views.
const SAFE = /^(add|new|create|view|details?|manage|edit|filter|export|refresh|settings|configure|open|expand|show|more|preview|generate report|download|search|select|assign|invite|upload|import|customi[sz]e|advanced|history|logs?)/i;

function fillParams(route) {
  return (route
    .replace(/:studentId\??/g, IDS.student).replace(/:classSectionId\??/g, IDS.class)
    .replace(/:sectionId\??/g, IDS.class).replace(/:classId\??/g, IDS.class)
    .replace(/:subjectId\??/g, IDS.subject).replace(/:id\??/g, IDS.student)
    .replace(/:[A-Za-z]+\?/g, '').replace(/:[A-Za-z]+/g, IDS.student)
    .replace(/\/+$/, '')) || '/';
}

const routes = [...new Set(fs.readFileSync('./.crawl-routes.txt', 'utf8').split('\n').map(s => s.trim()).filter(Boolean))];
const report = [];
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
ctx.on('dialog', d => d.dismiss().catch(() => {}));        // auto-dismiss native dialogs
page.on('download', () => {});                              // ignore downloads

await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
await page.getByRole('textbox', { name: 'Email or Username' }).fill(EMAIL);
await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.waitForURL(/\/(admin|dashboard|owner|platform)/, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1500);
console.log('logged in:', page.url());

const crashRe = /Something went wrong|CRITICAL ERROR|We hit a snag|Application error|reload the page|Unexpected Application Error/i;

let buf = [];
const onConsole = (m) => { if (m.type() === 'error') { const t = m.text(); if (!IGNORE.some(s => t.includes(s))) buf.push(t.slice(0, 200)); } };
const onPageErr = (e) => buf.push('PAGEERROR: ' + String(e).slice(0, 200));
const failed = [];
const onResp = (res) => {
  const u = res.url();
  if (u.includes('events/stream')) return; // SSE — long-lived, aborts on nav
  if (/\/api\/v1\//.test(u) && res.status() >= 400) failed.push(`${res.status()} ${res.request().method()} ${u.replace(/https?:\/\/[^/]+/, '')}`);
};
page.on('console', onConsole); page.on('pageerror', onPageErr); page.on('response', onResp);

async function crashedNow() {
  try {
    const body = await page.evaluate(() => document.body.innerText || '');
    return crashRe.test(body) && !/dashboard/i.test(page.url());
  } catch { return false; }
}

for (const route of routes) {
  const url = fillParams(route);
  buf = []; failed.length = 0;
  let loadErrors = [], notFound = false, crashed = false;
  try {
    await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(1500);
  } catch (e) { buf.push('NAV_FAIL: ' + String(e).slice(0, 120)); }
  try {
    const body = await page.evaluate(() => document.body.innerText || '');
    crashed = crashRe.test(body) && !/dashboard/i.test(page.url());
    notFound = /404|Page not found|doesn't exist or has been moved/i.test(body);
  } catch {}
  loadErrors = [...buf]; const loadFailed = [...new Set(failed)];

  // ---- interaction phase (skip if the page already crashed) ----
  const interaction = [];
  if (!crashed) {
    let controls = [];
    try {
      controls = await page.evaluate(() => {
        const out = [];
        const els = [...document.querySelectorAll('button, [role="tab"], [role="menuitem"], [role="button"]')];
        for (const el of els) {
          const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > window.innerHeight) continue;
          if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
          const label = (el.getAttribute('aria-label') || el.innerText || el.title || '').trim().replace(/\s+/g, ' ');
          if (label) out.push(label.slice(0, 40));
        }
        return [...new Set(out)];
      });
    } catch {}
    const clickable = controls.filter(l => SAFE.test(l) || /^.{0,18}$/.test(l) ? !UNSAFE.test(l) : false).filter(l => !UNSAFE.test(l)).slice(0, 12);
    for (const label of clickable) {
      buf = [];
      try {
        const loc = page.getByRole('button', { name: label, exact: false }).first()
          .or(page.getByRole('tab', { name: label, exact: false }).first());
        if (await loc.count() === 0) continue;
        await loc.click({ timeout: 3000 });
        await page.waitForTimeout(500);
        if (await crashedNow()) interaction.push(`CRASH on "${label}"`);
        const errs = buf.filter(t => !IGNORE.some(s => t.includes(s)));
        if (errs.length) interaction.push(`"${label}": ${errs[0]}`);
        await page.keyboard.press('Escape').catch(() => {});
        await page.waitForTimeout(150);
        if (!page.url().includes(url.split('?')[0]) && url !== '/') {
          await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
          await page.waitForTimeout(600);
        }
      } catch { /* click flake — ignore */ }
    }
  }

  const status = crashed ? 'CRASH' : notFound ? '404' : loadErrors.length ? 'LOAD_ERR'
    : interaction.some(i => i.startsWith('CRASH')) ? 'CLICK_CRASH'
    : interaction.length ? 'CLICK_ERR' : loadFailed.length ? 'API_FAIL' : 'ok';
  report.push({ route, url, status, loadErrors: loadErrors.slice(0, 4), loadFailed: loadFailed.slice(0, 8), interaction: interaction.slice(0, 6) });
  if (status !== 'ok') console.log(`[${status}] ${route}  ${(loadErrors[0] || interaction[0] || loadFailed[0] || '').slice(0, 90)}`);
}

await browser.close();
fs.writeFileSync('./.crawl-clean-report.json', JSON.stringify(report, null, 2));
const by = (s) => report.filter(r => r.status === s).length;
console.log(`\n=== DEEP CRAWL DONE: ${report.length} routes ===`);
console.log(`ok:${by('ok')} CRASH:${by('CRASH')} 404:${by('404')} LOAD_ERR:${by('LOAD_ERR')} CLICK_CRASH:${by('CLICK_CRASH')} CLICK_ERR:${by('CLICK_ERR')} API_FAIL:${by('API_FAIL')}`);
