import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

type Attempts = Record<'read' | 'insert' | 'update' | 'delete', string>;
type Table = {
  leadingColumns: string[];
  serviceReads: string;
  anon: { shipped: Attempts; mistaken: Attempts };
  authenticated: { shipped: Attempts; mistaken: Attempts };
};
type Report = {
  migrations: number;
  failures: unknown[];
  tables: Record<string, Table>;
};

const TABLES = [
  'platform_payment_callback_receipts',
  'platform_payment_callback_unmatched',
  'platform_payment_journal',
  'platform_payment_quotes',
];
/** An unmatched delivery names no school, so it has no tenant column. */
const TENANT_TABLES = TABLES.filter(
  (table) => table !== 'platform_payment_callback_unmatched',
);

/** Host-only repository contract: the committed migration chain, replayed. */
describe('platform payment tables on the replayed schema', () => {
  let report: Report;

  beforeAll(() => {
    report = JSON.parse(
      execFileSync(
        process.execPath,
        [join(__dirname, 'platform-payment-rls.pglite-runner.mjs')],
        { timeout: 540_000, maxBuffer: 4 * 1024 * 1024 },
      ).toString(),
    ) as Report;
  }, 600_000);

  it('replays every migration and holds a row the service role reads', () => {
    expect(report.failures).toEqual([]);
    expect(report.migrations).toBeGreaterThan(700);
    expect(Object.keys(report.tables)).toEqual(TABLES);
    for (const table of TABLES)
      expect(report.tables[table].serviceReads).toBe('rows:1');
  });

  it.each(TABLES)('%s gives client roles nothing as shipped', (table) => {
    const refused = {
      read: 'permission denied',
      insert: 'permission denied',
      update: 'permission denied',
      delete: 'permission denied',
    };
    expect(report.tables[table].anon.shipped).toEqual(refused);
    expect(report.tables[table].authenticated.shipped).toEqual(refused);
  });

  it.each(TABLES)(
    '%s still gives client roles nothing after a mistaken grant and permissive policy',
    (table) => {
      const nothing = {
        read: 'rows:0',
        insert: 'row-level security',
        update: 'affected:0',
        delete: 'affected:0',
      };
      expect(report.tables[table].anon.mistaken).toEqual(nothing);
      expect(report.tables[table].authenticated.mistaken).toEqual(nothing);
    },
  );

  it.each(TENANT_TABLES)('%s has an index leading with tenant_id', (table) => {
    expect(report.tables[table].leadingColumns).toContain('tenant_id');
  });
});
