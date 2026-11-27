import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  ENROLMENT_APPLICABILITY_MATRIX,
  ENROLMENT_TERTIARY_REUSE_OPEN,
  type ApplicabilityCase,
} from './enrolment-applicability.matrix';

// FR-023 (BP-ENROLMENT-CREATE-001; BP-BLUEPRINT-0215-R02-AC-001,
// BP-BLUEPRINT-0545-R04-AC-001): every atomic case carries explicit
// applicability and evidence, none is a blanket not-applicable, and reuse of the
// school path for tertiary applications leaves inquiry, equivalency and waitlist
// open.

const ALL: readonly ApplicabilityCase[] = [
  ...ENROLMENT_APPLICABILITY_MATRIX,
  ...ENROLMENT_TERTIARY_REUSE_OPEN,
];

describe('FR-023 enrolment applicability and evidence', () => {
  it('names the six atomic cases and the three tertiary reuse cases, each once', () => {
    const names = ALL.map((row) => row.case);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(
      expect.arrayContaining([
        'duplicate contacts',
        'conflicted reviewer',
        'revoked relation',
        'capacity race',
        'ambiguous payment',
        'interrupted transfer or batch',
        'tertiary inquiry',
        'tertiary equivalency',
        'tertiary waitlist',
      ]),
    );
  });

  it('marks no case NOT_APPLICABLE without a decision receipt and none as a blanket', () => {
    for (const row of ALL) {
      if (row.applicability === 'NOT_APPLICABLE')
        expect(row.decision_ref).toBeTruthy();
    }
    expect(ALL.some((row) => row.applicability !== 'NOT_APPLICABLE')).toBe(
      true,
    );
  });

  it('backs every APPLIES case, and every OPEN case that cites evidence, with a real test title', () => {
    for (const row of ALL) {
      if (!row.evidence_spec) {
        expect(row.applicability).not.toBe('APPLIES');
        continue;
      }
      const file = join(__dirname, row.evidence_spec);
      expect(existsSync(file)).toBe(true);
      expect(readFileSync(file, 'utf8')).toContain(`'${row.evidence_test}'`);
    }
  });

  it('keeps every tertiary reuse case OPEN with its blocking reason', () => {
    expect(Array.from(ENROLMENT_TERTIARY_REUSE_OPEN).length).toBeGreaterThan(0);
    for (const row of ENROLMENT_TERTIARY_REUSE_OPEN) {
      expect(row.applicability).toBe('OPEN');
      expect(row.open_reason).toBeTruthy();
    }
  });
});
