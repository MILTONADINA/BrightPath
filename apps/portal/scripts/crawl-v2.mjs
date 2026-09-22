// High-signal crawler. Load phase: per settled page capture ErrorBoundary crashes,
// page-404s, REAL js errors (TypeError/ReferenceError/...), API 4xx-5xx by status,
// and React dev warnings (separate low-priority bucket). Interaction phase: click
// tabs + safe buttons, flag ONLY unambiguous ErrorBoundary crashes (console during
// rapid clicking is artifact-prone and ignored). Run: node scripts/crawl-v2.mjs
import { chromium } from '@playwright/test';
import fs from 'fs';
import { resolveCrawlConfig } from './crawl-config.mjs';

const { baseUrl: BASE, email: EMAIL, password: PASSWORD } = resolveCrawlConfig();
const IDS = { student: '74231011-be41-49ba-b58d-4c8cf33378a2', class: '4f114e32-0b7a-48c3-baef-b812379914ee', subject: '7a70cb33-faff-4b67-a51b-fdde777b97d0', assessment: 'aab722d1-045f-4062-a6c9-f05831ce89d2' };

// Real JS errors worth flagging (not warnings, not network aborts).
const REAL_ERR = /TypeError|ReferenceError|is not a function|Cannot read|is not defined|is not iterable|Maximum update depth|Rendered (more|fewer) hooks|Invalid hook call|Objects are not valid as a React child/i;
// React dev warnings — captured separately, low priority.
const WARN_RE = /Warning: |Each child in a list|Invalid prop|Failed prop type|same key|validateDOMNesting|deprecated/i;
const NAV_NOISE = /Failed to fetch|ERR_ABORTED|Failed to load resource|net::ERR_|NetworkError|forwardRef render functions|Download the React DevTools|React Router Future Flag|link preload|\[vite\]|ResizeObserver/i;
const UNSAFE = /delete|remove|save|submit|confirm|\bpay\b|send|suspend|archive|deactivate|disable|logout|sign out|reset|revoke|approve|reject|publish|deduct|withdraw|cancel|terminate|expel|drop\b|clear|purge|destroy|grant|charge|refund|merge|promote|demote/i;
const SAFE = /^(add|new|create|view|details?|manage|edit|filter|export|refresh|settings|configure|open|expand|show|more|preview|generate|download|search|select|assign|invite|upload|import|customi|advanced|history|tab|next|previous|all|active|pending|completed)/i;

function fillParams(route) {
  // Assessment-detail routes use an assessment id for :id, not a student id.
  if (/assessment/i.test(route)) route = route.replace(/:id\??/g, IDS.assessment);
  return (route.replace(/:studentId\??/g, IDS.student).replace(/:classSectionId\??/g, IDS.class)
    .replace(/:sectionId\??/g, IDS.class).replace(/:classId\??/g, IDS.class).replace(/:subjectId\??/g, IDS.subject)
    .replace(/:id\??/g, IDS.student).replace(/:[A-Za-z]+\?/g, '').replace(/:[A-Za-z]+/g, IDS.student).replace(/\/+$/, '')) || '/';
}
const routes = [...new Set(fs.readFileSync('./.crawl-routes.txt', 'utf8').split('\n').map(s => s.trim()).filter(Boolean))];
const DO_INTERACT = !process.argv.includes('--load-only');
const report = [];
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
ctx.on('dialog', d => d.dismiss().catch(() => {}));
const page = await ctx.newPage();
page.on('download', () => {});

await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
await page.getByRole('textbox', { name: 'Email or Username' }).fill(EMAIL);
await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.waitForURL(/\/(admin|dashboard|owner|platform)/, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(2000);
console.log('logged in:', page.url());

const crashRe = /Something went wrong|CRITICAL ERROR|We hit a snag|Application error|Unexpected Application Error|reload the page/i;
let jsErrs = [], warns = []; const apiFail = [];
page.on('console', m => { if (m.type() !== 'error' && m.type() !== 'warning') return; const t = m.text(); if (NAV_NOISE.test(t)) return; if (REAL_ERR.test(t)) jsErrs.push(t.slice(0, 200)); else if (WARN_RE.test(t)) warns.push(t.slice(0, 120)); });
page.on('pageerror', e => { const t = String(e); if (!NAV_NOISE.test(t)) jsErrs.push('PAGEERROR: ' + t.slice(0, 200)); });
// 429 = rate-limited. Under this crawl's artificial speed the fire-and-forget audit
// logger (POST /security/events) trips its limiter; a human navigating at normal pace
// never approaches it and the page renders regardless. The limiter working as designed
// is not a navigation bug, so it is not counted.
page.on('response', r => { const u = r.url(); if (u.includes('events/stream') || r.status() === 429) return; if (/\/api\/v1\//.test(u) && r.status() >= 400) apiFail.push(`${r.status()} ${r.request().method()} ${u.replace(/https?:\/\/[^/]+/, '')}`); });

async function bodyText() { try { return await page.evaluate(() => document.body.innerText || ''); } catch { return ''; } }

for (const route of routes) {
  const url = fillParams(route);
  jsErrs = []; warns = []; apiFail.length = 0;
  try { await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded', timeout: 20000 }); await page.waitForTimeout(2500); }
  catch (e) { jsErrs.push('NAV_FAIL: ' + String(e).slice(0, 120)); }
  const body = await bodyText();
  const crashed = crashRe.test(body) && !/dashboard/i.test(page.url());
  const notFound = /404|Page not found|doesn't exist or has been moved/i.test(body);
  const loadJs = [...new Set(jsErrs)], loadWarn = [...new Set(warns)], loadApi = [...new Set(apiFail)];

  const clickCrash = [];
  if (DO_INTERACT && !crashed && !notFound) {
    let controls = [];
    try {
      controls = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll('button,[role="tab"],[role="menuitem"]')) {
          const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4 || r.top > window.innerHeight || r.bottom < 0 || el.disabled) continue;
          const l = (el.getAttribute('aria-label') || el.innerText || el.title || '').trim().replace(/\s+/g, ' ');
          if (l) out.push(l.slice(0, 40));
        }
        return [...new Set(out)];
      });
    } catch {}
    for (const label of controls.filter(l => !UNSAFE.test(l) && (SAFE.test(l) || l.length <= 16)).slice(0, 14)) {
      try {
        const loc = page.getByRole('button', { name: label, exact: false }).first().or(page.getByRole('tab', { name: label, exact: false }).first());
        if (await loc.count() === 0) continue;
        await loc.click({ timeout: 2500 });
        await page.waitForTimeout(450);
        const b2 = await bodyText();
        if (crashRe.test(b2) && !/dashboard/i.test(page.url())) clickCrash.push(`CRASH on "${label}"`);
        await page.keyboard.press('Escape').catch(() => {});
        await page.waitForTimeout(150);
        if (!page.url().includes(url.split('?')[0]) && url !== '/') { await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {}); await page.waitForTimeout(800); }
      } catch {}
    }
  }
  const status = crashed ? 'CRASH' : notFound ? 'PAGE404' : loadJs.length ? 'JS_ERR' : clickCrash.length ? 'CLICK_CRASH' : loadApi.length ? 'API_FAIL' : loadWarn.length ? 'WARN' : 'ok';
  report.push({ route, url, status, jsErrors: loadJs.slice(0, 4), apiFail: loadApi.slice(0, 8), clickCrash, warnings: loadWarn.slice(0, 3) });
  if (status !== 'ok' && status !== 'WARN') console.log(`[${status}] ${route}  ${(loadJs[0] || clickCrash[0] || loadApi[0] || '').slice(0, 90)}`);
}
await browser.close();
fs.writeFileSync('./.crawl-v2-report.json', JSON.stringify(report, null, 2));
const by = s => report.filter(r => r.status === s).length;
console.log(`\n=== CRAWL v2 DONE: ${report.length} routes ===`);
console.log(`ok:${by('ok')} CRASH:${by('CRASH')} PAGE404:${by('PAGE404')} JS_ERR:${by('JS_ERR')} CLICK_CRASH:${by('CLICK_CRASH')} API_FAIL:${by('API_FAIL')} WARN:${by('WARN')}`);
