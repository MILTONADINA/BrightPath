import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

interface Report {
  migrations: number;
  failures: unknown[];
  sections: Record<string, string>;
}

const SECTIONS = [
  'AC2 a card reconcile puts the quoted money on the invoice',
  'AC2 an M-Pesa reconcile puts the quoted money on the invoice',
  'AC3 card reconcile, callback, callback: settled once',
  'AC3 M-Pesa reconcile, callback, callback: settled once',
  'AC3 card callback, callback, reconcile: settled once',
  'AC3 M-Pesa callback, callback, reconcile: settled once',
  'AC3 card both at once: settled once',
  'AC3 M-Pesa both at once: settled once',
  'AC3 a crash between journal and settlement is settled by a later read',
  'S-4 a settlement that fails part way changes nothing and is retried',
  'S-9 a card payment settles whatever the school-side Stripe key says',
  'AC4 a held or given-up attempt is never settled',
  'AC4 a paid attempt is refused every release',
  'AC4 a contradicted success is never settled',
  'AC4 never across a tenant or a school',
  'AC4 a payment is never settled from another payment of the same school',
  'AC4 a late success on a given-up attempt never reaches the next payment',
  'AC2 the reference is taken only from the marker of this payment',
  'S-6 a row another path completed is never written again',
  'S-7 money for an invoice already paid is held for refund, not applied',
  'AC5 the tenant cache is dropped after the commit and only then',
  'after settlement a late callback and a reconcile change no money',
];

/** Host-only repository contract: settlement on the replayed chain. */
describe('Feature 93 settlement of a platform-paid payment', () => {
  let report: Report;

  beforeAll(() => {
    report = JSON.parse(
      execFileSync(
        process.execPath,
        [
          require.resolve('tsx/cli'),
          // The school-finance settlement needs the backend's decorator settings.
          '--tsconfig',
          join(__dirname, '../../tsconfig.json'),
          join(__dirname, 'platform-payment-settlement.pglite-runner.mjs'),
        ],
        {
          cwd: join(__dirname, '../../..'),
          timeout: 540_000,
          maxBuffer: 4 * 1024 * 1024,
        },
      ).toString(),
    ) as Report;
  }, 600_000);

  it('replays every migration and runs exactly the listed sections', () => {
    expect(report.failures).toEqual([]);
    expect(report.migrations).toBeGreaterThan(700);
    expect(Object.keys(report.sections)).toEqual(SECTIONS);
  });

  it.each(SECTIONS)('%s', (name) => {
    expect(report.sections[name]).toBe('ok');
  });
});
