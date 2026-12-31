/**
 * Feature 96 FR-023: the two-connection race runs only by hand on a real
 * PostgreSQL, so the default run keeps it from being removed or hollowed out.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const LIVE = join(__dirname, 'testing/enrolment-race.postgres.live.test.ts');

describe('BP-ENROLMENT-CREATE-001 FR-023: the live race file', () => {
  const text = readFileSync(LIVE, 'utf8');

  it.each([
    'placement first, then',
    'first, then placement',
    'two placements of one learner into two cohorts of the year',
    'a retried placement that lost the race returns the first result',
    'two overlapping bulk runs in opposite order end without a deadlock',
  ])('keeps its two-connection case: %s', (title) => {
    expect(text).toContain(title);
  });

  it('still makes both writers wait on the lock a third connection holds', () => {
    expect(text).toContain('await waiting(1)');
    expect(text).toContain('await waiting(2)');
    expect(text.match(/await race\(/g)?.length).toBeGreaterThanOrEqual(5);
    expect(text).not.toMatch(/\.(skip|todo|only)\b/);
  });
});
