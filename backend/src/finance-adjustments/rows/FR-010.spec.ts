import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const dir = path.resolve(__dirname, '..');
const sources = readdirSync(dir)
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))
  .map((f) => ({ f, text: readFileSync(path.join(dir, f), 'utf8') }));

const FACTS = [
  'ledger_settlements',
  'ledger_corrections',
  'ledger_correction_decisions',
  'aid_decisions',
  'aid_credits',
  'aid_appeal_decisions',
  'finance_plan_agreements',
  'finance_plan_events',
];

describe('FR-010 settlement, correction, award and plan facts are append-only', () => {
  it.each(FACTS)('no feature-18 code path updates or deletes %s', (model) => {
    const offenders = sources.filter(({ text }) =>
      new RegExp(
        `\\.${model}\\.(?:update|updateMany|upsert|delete|deleteMany)\\(`,
      ).test(text),
    );
    expect(offenders.map((o) => o.f)).toEqual([]);
  });

  it('never writes legacy mutable money columns', () => {
    const offenders = sources.filter(({ text }) =>
      /amount_paid|\.invoices\.(?:update|updateMany)\(|\.payments\.(?:create|update)/.test(
        text,
      ),
    );
    expect(offenders.map((o) => o.f)).toEqual([]);
  });
});
