#!/usr/bin/env node
// One-day release cooldown for pnpm-lock.yaml (.npmrc `minimum-release-age=1440`
// cannot be enabled on the pinned pnpm 9). Every package version that the lock
// gains relative to a base ref must have been published at least --min-minutes
// before --at. Reads the public npm registry only (`npm view <name> time`).
//
//   node scripts/check-lock-release-age.mjs --base <git-ref> [--lock <path>] [--at <ISO>] [--min-minutes 1440]
//   node scripts/check-lock-release-age.mjs --selftest
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export function lockPackageVersions(text) {
  const out = new Set();
  let inPackages = false;
  for (const line of text.split('\n')) {
    if (line === 'packages:') { inPackages = true; continue; }
    if (/^\S/.test(line)) { inPackages = false; continue; }
    if (!inPackages) continue;
    const m = line.match(/^ {2}'?(@?[^@\s']+)@([^(:'\s]+)'?:/);
    if (m) out.add(`${m[1]}@${m[2]}`);
  }
  return out;
}

export function addedVersions(baseText, headText) {
  const base = lockPackageVersions(baseText);
  return [...lockPackageVersions(headText)].filter((p) => !base.has(p)).sort();
}

// published: Map 'name@version' -> ISO string | undefined
export function tooYoung(added, published, at, minMinutes) {
  const limit = Date.parse(at) - minMinutes * 60_000;
  const failures = [];
  for (const p of added) {
    const t = published.get(p);
    if (!t) failures.push(`${p}: no publish time in the registry`);
    else if (Date.parse(t) > limit) failures.push(`${p}: published ${t}, under ${minMinutes} minutes before ${at}`);
  }
  return failures;
}

function selftest() {
  const lock = (v) => `lockfileVersion: '9.0'\n\npackages:\n\n  '@a/b@1.0.0':\n    resolution: {}\n\n  c@${v}:\n    resolution: {}\n\nsnapshots:\n\n  c@9.9.9: {}\n`;
  const added = addedVersions(lock('1.0.0'), lock('2.0.0'));
  const cases = [
    [JSON.stringify(added) === '["c@2.0.0"]', 'only the new version is checked'],
    [tooYoung(added, new Map([['c@2.0.0', '2026-01-01T00:00:00Z']]), '2026-01-02T00:00:01Z', 1440).length === 0, 'a day-old release passes'],
    [tooYoung(added, new Map([['c@2.0.0', '2026-01-01T00:00:00Z']]), '2026-01-01T23:59:59Z', 1440).length === 1, 'a release under a day old fails'],
    [tooYoung(added, new Map(), '2026-01-02T00:00:00Z', 1440).length === 1, 'an unknown publish time fails closed'],
  ];
  const bad = cases.filter(([ok]) => !ok).map(([, why]) => why);
  if (bad.length) { console.error(`FAIL: lock release-age selftest: ${bad.join('; ')}`); process.exit(1); }
  console.log(`PASS: lock release-age selftest (${cases.length} cases)`);
}

function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  const opt = (k, d) => { const i = argv.indexOf(k); return i === -1 ? d : argv[i + 1]; };
  const base = opt('--base');
  if (!base) { console.error('FAIL: --base <git-ref> is required'); process.exit(2); }
  const at = opt('--at', new Date().toISOString());
  const minMinutes = Number(opt('--min-minutes', '1440'));
  const baseText = execFileSync('git', ['show', `${base}:pnpm-lock.yaml`], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const added = addedVersions(baseText, readFileSync(opt('--lock', 'pnpm-lock.yaml'), 'utf8'));
  const published = new Map();
  for (const p of added) {
    const sep = p.lastIndexOf('@');
    try {
      const times = JSON.parse(execFileSync('npm', ['view', p.slice(0, sep), 'time', '--json'], { encoding: 'utf8' }));
      published.set(p, times[p.slice(sep + 1)]);
    } catch { /* left unset: reported as unknown, fail closed */ }
  }
  const failures = tooYoung(added, published, at, minMinutes);
  if (failures.length) {
    for (const f of failures) console.error(`FAIL: ${f}`);
    process.exit(1);
  }
  console.log(`PASS: ${added.length} package versions added since ${base} were each published at least ${minMinutes} minutes before ${at}`);
}

main(process.argv.slice(2));
