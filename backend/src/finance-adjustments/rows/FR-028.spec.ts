import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { LEGACY_FINANCE_WRITERS, legacyFinanceWritersDisposed } from '../finance-legacy-writers.inventory';

const srcRoot = path.resolve(__dirname, '../..');

function controllers(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === 'finance-adjustments' ? [] : controllers(full);
    return name.endsWith('.controller.ts') ? [full] : [];
  });
}

/** Money-writing handlers: POST/PATCH/DELETE in a school-fee finance controller. */
function moneyWriters(): Array<{ controller: string; method: string; route: string }> {
  const out: Array<{ controller: string; method: string; route: string }> = [];
  for (const dir of ['finance', 'financial']) {
    for (const file of controllers(path.join(srcRoot, dir))) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/@(Post|Patch|Delete)\(\s*'([^']*)'\s*\)/g)) {
        if (/payments|refunds|reconciliation|reconcile|credit-notes|payment-plans/.test(m[2])) {
          out.push({ controller: path.basename(file), method: m[1].toUpperCase(), route: m[2] });
        }
      }
    }
  }
  return out;
}

describe('FR-028 ledger is the only school-fee money write contract', () => {
  it('is not disposed while any legacy writer is LIVE, so no ledger op is admitted', () => {
    expect(LEGACY_FINANCE_WRITERS.some((w) => w.disposition === 'LIVE')).toBe(true);
    expect(legacyFinanceWritersDisposed()).toBe(false);
  });

  it('every money-writing finance handler is on the inventory', () => {
    const inventory = new Set(LEGACY_FINANCE_WRITERS.map((w) => `${w.controller}:${w.method}`));
    const missing = moneyWriters().filter((w) => !inventory.has(`${w.controller}:${w.method}`));
    expect(missing).toEqual([]);
  });
});
