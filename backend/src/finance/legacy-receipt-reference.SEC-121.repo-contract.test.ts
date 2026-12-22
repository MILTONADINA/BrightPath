import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Host-only repository contract: actual ledger DDL and the additive migration. */
describe('SEC-121 case-insensitive receipt identity in PostgreSQL', () => {
  const migrations = join(__dirname, '../../../supabase/migrations');
  const source = readFileSync(
    join(migrations, '20261110124439_18_finance_adjustments_ledger.sql'),
    'utf8',
  );
  const ddl = source.match(
    /CREATE TABLE public\.ledger_settlements \([\s\S]*?\n\);/,
  )?.[0];
  const migration = readFileSync(
    join(migrations, '20261222091000_receipt_reference_case_insensitive.sql'),
    'utf8',
  );

  function run(mode: string): unknown {
    if (!ddl) throw new Error('Ledger settlement migration DDL missing');
    return JSON.parse(
      execFileSync(
        process.execPath,
        [join(__dirname, 'legacy-receipt-reference.pglite-runner.mjs')],
        {
          input: JSON.stringify({ ddl, migration, mode }),
          timeout: 60_000,
          maxBuffer: 1024 * 1024,
        },
      ).toString(),
    );
  }

  it('refuses case-equivalent historical and queued receipts without changing exact money or scope namespaces', () => {
    expect(run('dedup')).toEqual({
      duplicate_refused: true,
      sibling_duplicate_refused: true,
      other_tenant_and_kind_preserved: true,
      queued_winners: 1,
      historical_spelling: 'Rcp-Case-1',
      amount_minor: '150000',
    });
  }, 70_000);

  it('fails closed on existing case-equivalent history and preserves both original facts', () => {
    expect(run('existing-duplicates')).toEqual({
      refused: true,
      preserved_rows: 2,
    });
  }, 70_000);
});
