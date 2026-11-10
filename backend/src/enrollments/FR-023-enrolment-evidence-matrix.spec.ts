import * as fs from 'fs';
import * as path from 'path';
import {
  ENROLMENT_EVIDENCE_MATRIX,
  TERTIARY_OPEN_REQUIREMENTS,
} from './enrolment-evidence-matrix';

// Row FR-023 (BP-ENROLMENT-CREATE-001): explicit applicability and evidence per case.
describe('FR-023 enrolment evidence matrix', () => {
  const cases = ENROLMENT_EVIDENCE_MATRIX.map((row) => row.case);

  it('covers every required atomic case exactly once', () => {
    expect([...cases].sort()).toEqual(
      [
        'AMBIGUOUS_PAYMENT',
        'CAPACITY_RACE',
        'CONFLICTED_REVIEWER',
        'DUPLICATE_CONTACTS',
        'INTERRUPTED_TRANSFER_BATCH',
        'REVOKED_RELATION',
        'TERTIARY_ADMISSION_REUSE',
      ].sort(),
    );
    expect(new Set(cases).size).toBe(cases.length);
  });

  it('never leaves a case as a blanket not-applicable with no reason', () => {
    for (const row of ENROLMENT_EVIDENCE_MATRIX) {
      expect(['APPLIES', 'DOES_NOT_APPLY_IN_V1']).toContain(row.applicability);
      expect(row.applicabilityReason.trim().length).toBeGreaterThan(0);
      expect(row.evidence.note.trim().length).toBeGreaterThan(0);
    }
  });

  it('points every evidenced case at a source file that exists', () => {
    const backendRoot = path.resolve(__dirname, '..', '..');
    for (const row of ENROLMENT_EVIDENCE_MATRIX) {
      if (row.evidence.status !== 'EVIDENCED') continue;
      expect(fs.existsSync(path.join(backendRoot, row.evidence.ref))).toBe(
        true,
      );
    }
  });

  it('keeps the tertiary reuse requirements open, not satisfied by school endpoints', () => {
    const tertiary = ENROLMENT_EVIDENCE_MATRIX.find(
      (row) => row.case === 'TERTIARY_ADMISSION_REUSE',
    );
    expect(tertiary?.applicability).toBe('APPLIES');
    expect(tertiary?.evidence.status).toBe('OPEN');
    expect(TERTIARY_OPEN_REQUIREMENTS).toEqual([
      'inquiry',
      'equivalency',
      'waitlist',
    ]);
  });
});
