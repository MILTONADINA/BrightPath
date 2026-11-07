import { readFileSync } from 'fs';
import { join } from 'path';

// Contract checks for the self-host crontab example. The example is the only
// place that states how the env file is owned and read, so these assertions
// keep its ownership model consistent with how the crontab lines run.
const CRONTAB_PATH = join(
  __dirname,
  '..',
  '..',
  '..',
  'deploy',
  'selfhost',
  'crontab.example',
);

function readCrontab(): string {
  return readFileSync(CRONTAB_PATH, 'utf8');
}

describe('deploy/selfhost/crontab.example ownership model', () => {
  it('states that the env file is owned by the service user that runs the crontab', () => {
    const header = readCrontab()
      .split('\n')
      .filter((line) => line.startsWith('#'))
      .join('\n');

    expect(header).toContain('owned by the service user');
    expect(header).toContain('mode 0600');
    expect(header).not.toContain('root-owned');
  });

  it('gives an install step that creates the env file owned by the service user with mode 0600', () => {
    const header = readCrontab()
      .split('\n')
      .filter((line) => line.startsWith('#'))
      .join('\n');

    expect(header).toMatch(
      /install -o \S+ -g \S+ -m 0600 \S+ \/etc\/brightpath\/backend\.env/,
    );
  });

  it('does not set SCHEDULER_MODE, which no code reads (scheduling is Vercel Cron or the host crontab itself)', () => {
    expect(readCrontab()).not.toContain('SCHEDULER_MODE');
  });
});
