import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

type Report = {
  migrations: number;
  failures: unknown[];
  sections: Record<string, string>;
};

const SECTIONS = [
  'the finance cleanup never fails a payable platform intent',
  'an M-Pesa token failure sends nothing and frees the claim',
  'a definitive M-Pesa rejection frees the claim',
  'a definitive card rejection frees the claim',
  'an unknown send outcome keeps the claim',
  'a Daraja 5xx or 429 with an error body keeps the claim',
  'a terminal provider failure retires the reservation',
  'the database refuses a release without its proof',
  'a failed account read after the claim frees it',
  'a claim left before any send is released by reconcile',
  'a lost card reply older than a day names the operator action',
  'a lost M-Pesa reply older than a day names the operator action',
  'an M-Pesa prompt never confirmed paid or cancelled has an operator way out',
  'an operator cannot retire an attempt that reported money',
  'reserve, release and retire run under the service role',
  'a school-finance card request in flight is never posted over',
  'a school-finance M-Pesa request in flight is never posted over',
  'the finance path never posts a platform reservation',
  'an unclaimed stale reservation gives way to the amount now due',
  'a reservation is made for one tenant and school',
  'a release as never sent and a dispatch cannot both win',
  'reconcile leaves a claim that may still be on its way to send',
  'reconcile never releases an attempt that was dispatched meanwhile',
  'the database refuses a never-sent release after a dispatch',
  'a success reported after any release is quarantined',
  'a quote gone stale at dispatch answers QUOTE_STALE and sends nothing',
  'a reference held by another reservation row binds nothing',
  'a reservation no provider can take is refused before it is made',
  'a never-claimed reservation is cancelled on a recorded decision',
  'a completed payment in another currency makes the invoice not payable',
  'a success for more than is still due is held for reconciliation',
  'recovery after a lost card reply sends nothing once less is due',
  'checkout serves no card secret once less is due',
  'an operator retire asks the provider first for a bound prompt',
  'a card success after a lost reply was given up is quarantined',
  'F5 an operator retire is refused on each sign of money',
  'F5 the release guard refuses each unproven case',
  'F5 a released attempt is neither dispatched nor released again',
  'F5 a marked reservation is never claimed',
  'F5 reserve refuses an invoice with nothing to pay',
  'F2 a cancel is refused once anything may have been sent',
  'P8-72 INV-MONEY-271 a platform collection and a school fee collection write separate ledgers',
  'a reused reservation is read back with the quote it already has',
];

/** Host-only repository contract: money flows on the replayed chain. */
describe('platform payment money flows on the replayed schema', () => {
  let report: Report;

  beforeAll(() => {
    report = JSON.parse(
      execFileSync(
        process.execPath,
        [
          require.resolve('tsx/cli'),
          // The school-finance helpers need the backend's decorator settings.
          '--tsconfig',
          join(__dirname, '../../tsconfig.json'),
          join(__dirname, 'platform-payment-money.pglite-runner.mjs'),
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
