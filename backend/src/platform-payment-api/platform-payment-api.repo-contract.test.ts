import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

type Report = {
  migrations: number;
  failures: unknown[];
  sections: Record<string, string>;
};

const SECTIONS = [
  'the quote lookup carries tenant and school',
  'a card start, status and checkout over the journal',
  'sign-up evidence reads the reservation',
  'the review list holds attempted unfinished payments only',
  'a school lists its bill and publishes the quote it pays',
  'a held payment is applied by two operators once',
  'a held payment is never applied to a plan checkout',
  'return owed settles nothing and stays listed',
  'an unheld or unequal payment is not applied',
  'the re-drive offers paid unsettled rows only',
];

/** Host-only repository contract: the routes' services on the replayed chain. */
describe('platform payment API on the replayed schema', () => {
  let report: Report;

  beforeAll(() => {
    report = JSON.parse(
      execFileSync(
        process.execPath,
        [
          require.resolve('tsx/cli'),
          '--tsconfig',
          join(__dirname, '../../tsconfig.json'),
          join(__dirname, 'platform-payment-api.pglite-runner.mjs'),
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

  it.each(SECTIONS)(
    'PPR-AC2 PPR-AC5 PPR-AC7 PPR-AC9 PPR-AC12 PPR-AC13 PPR-AC15: %s',
    (name) => {
      expect(report.sections[name]).toBe('ok');
    },
  );
});
