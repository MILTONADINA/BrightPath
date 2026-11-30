import { readFileSync, readdirSync } from 'fs';
import { join, resolve } from 'path';

/**
 * feature-96 FR-002 / BP-ENROLMENT-CREATE-001 decision D (PROFILE-R2 answer sheet, question 15).
 * The legacy promotion and bulk routes on `student_enrollments` are not release-catalogue
 * entries; they are unmapped in the committed baseline, so they are refused in a
 * release-restricted runtime. No promotion path may write `enrolment_memberships`
 * here; a future membership-based promotion must import the shared definition
 * (enrolment-prerequisite-policy.helper.ts).
 */
const BACKEND_ROOT = resolve(__dirname, '../../..');
const LEGACY_ROUTES = [
  'POST /api/v1/enrollments/bulk',
  'POST /api/v1/enrollments/bulk-students',
  'POST /api/v1/enrollments/promote',
  'POST /api/v1/enrollments/batch-promote',
];

describe('feature-96 FR-002 BP-ENROLMENT-CREATE-001 decision D: legacy promotion routes stay refused in release mode', () => {
  const baseline = readFileSync(
    join(BACKEND_ROOT, 'release-catalogue-unmapped.baseline'),
    'utf8',
  ).split('\n');
  const catalogue = readFileSync(
    join(BACKEND_ROOT, 'src/release-catalogue/release-catalogue.entries.ts'),
    'utf8',
  );

  it.each(LEGACY_ROUTES)(
    '%s is unmapped in the baseline and absent from the release catalogue',
    (binding) => {
      expect(baseline).toContain(binding);
      expect(catalogue).not.toContain(`'${binding}'`);
    },
  );

  it('no enrollment promotion source writes enrolment_memberships (no promotion code is built here)', () => {
    const dir = join(BACKEND_ROOT, 'src/enrollments');
    const promotionFiles = readdirSync(dir).filter(
      (f) => /promot/i.test(f) && f.endsWith('.ts') && !f.endsWith('.spec.ts'),
    );
    expect(promotionFiles.length).toBeGreaterThan(0);
    for (const file of promotionFiles) {
      expect(readFileSync(join(dir, file), 'utf8')).not.toContain(
        'enrolment_memberships',
      );
    }
  });
});
