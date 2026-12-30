import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

type Report = {
  migrations: number;
  failures: unknown[];
  sections: Record<string, string>;
};

const SECTIONS = [
  'conflict loop keeps to the writing tenant',
  'conflict loop keeps to the writing school',
  'every trigger read names tenant and school',
  'a replayed contradiction fans out once per payment',
  'one event id settles one payment only',
  'the database refuses paid over a review reason',
  'the database refuses paid on an unconfirmed callback reference',
  'a quote overtaken by another payment is refused at collection',
  'a reused provider reference is refused by code and held',
  'a mismatch record persists and refuses paid',
  'a reservation prompted elsewhere is not quoted or loaded',
  'a dispatched or paid reservation gets no second prompt or intent',
];

/** Host-only repository contract: trigger behaviour on the replayed chain. */
describe('platform payment triggers on the replayed schema', () => {
  let report: Report;

  beforeAll(() => {
    report = JSON.parse(
      execFileSync(
        process.execPath,
        [
          '--import',
          'tsx',
          join(__dirname, 'platform-payment-triggers.pglite-runner.mjs'),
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
