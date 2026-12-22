import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

type Report = {
  migrations: number;
  failures: unknown[];
  sections: Record<string, string>;
};

const SECTIONS = ['the finance cleanup never fails a payable platform intent'];

/** Host-only repository contract: money flows on the replayed chain. */
describe('platform payment money flows on the replayed schema', () => {
  let report: Report;

  beforeAll(() => {
    report = JSON.parse(
      execFileSync(
        process.execPath,
        [
          '--import',
          'tsx',
          join(__dirname, 'platform-payment-money.pglite-runner.mjs'),
        ],
        {
          cwd: join(__dirname, '../../..'),
          // The school-finance helpers need the backend's decorator settings.
          env: {
            ...process.env,
            TSX_TSCONFIG_PATH: join(__dirname, '../../tsconfig.json'),
          },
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
