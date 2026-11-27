import { readFileSync } from 'fs';
import { join } from 'path';
import { ENROLMENT_APPLICABILITY_MATRIX } from './enrolment-applicability.matrix';

// FR-023 (BP-ENROLMENT-CREATE-001): every case states its applicability; an
// APPLIES case names a real spec test; no case is a blanket not-applicable.

const SPEC_DIR = __dirname;

describe('BP-ENROLMENT-CREATE-001 FR-023 applicability matrix', () => {
  it('names the six cases the spec requires, each once', () => {
    const cases = ENROLMENT_APPLICABILITY_MATRIX.map((row) => row.case).sort();
    expect(cases).toEqual(
      [
        'ambiguous payment',
        'capacity race',
        'conflicted reviewer',
        'duplicate contacts',
        'interrupted transfer or batch',
        'revoked relation',
      ].sort(),
    );
  });

  it('gives every case an explicit applicability; none is a blanket not-applicable', () => {
    for (const row of ENROLMENT_APPLICABILITY_MATRIX) {
      expect(['APPLIES', 'NOT_APPLICABLE', 'OPEN']).toContain(
        row.applicability,
      );
    }
    expect(
      ENROLMENT_APPLICABILITY_MATRIX.every(
        (row) => row.applicability === 'NOT_APPLICABLE',
      ),
    ).toBe(false);
  });

  it('accepts NOT_APPLICABLE only with a decision receipt reference', () => {
    expect(Array.from(ENROLMENT_APPLICABILITY_MATRIX).length).toBeGreaterThan(
      0,
    );
    for (const row of ENROLMENT_APPLICABILITY_MATRIX) {
      if (row.applicability === 'NOT_APPLICABLE') {
        expect(row.decision_ref).toBeTruthy();
      }
    }
  });

  it('gives every OPEN case the reason that blocks it', () => {
    expect(Array.from(ENROLMENT_APPLICABILITY_MATRIX).length).toBeGreaterThan(
      0,
    );
    for (const row of ENROLMENT_APPLICABILITY_MATRIX) {
      if (row.applicability === 'OPEN') {
        expect(row.open_reason).toBeTruthy();
      }
    }
  });

  it('points every APPLIES case at a test title that exists in the named spec file', () => {
    expect(Array.from(ENROLMENT_APPLICABILITY_MATRIX).length).toBeGreaterThan(
      0,
    );
    for (const row of ENROLMENT_APPLICABILITY_MATRIX) {
      if (row.applicability !== 'APPLIES') continue;
      const source = readFileSync(
        join(SPEC_DIR, row.evidence_spec ?? ''),
        'utf8',
      );
      expect(source).toContain(`it('${row.evidence_test}'`);
    }
  });
});
