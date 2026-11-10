import {
  operationReadiness,
  type TenantAuthorityConfig,
} from './transcript-authority-readiness.helper';

/**
 * FR-001 / US-90.1 (BP-BLUEPRINT-0579-001): an institution without transcript,
 * grading, GPA or fee authority gets "not configured" and no inferred scale,
 * fee or official transcript.
 */
describe('FR-001 no inferred grading, transcript or fee authority', () => {
  const fullyConfigured: TenantAuthorityConfig = {
    grading_scale: { version: 1 },
    gpa_rule: { version_no: 1 },
    issuer_schema: { issuer_id: 'issuer-1' },
    fee_schedule: { version: 1 },
    disclosure_policy: { issuer_id: 'issuer-1' },
  };

  it('FR-001 answers not_configured for every operation on an empty tenant and infers nothing', () => {
    const empty: TenantAuthorityConfig = {};
    for (const operation of [
      'grade_mapping',
      'gpa',
      'official_transcript',
      'fee',
    ] as const) {
      expect(operationReadiness(operation, empty).status).toBe(
        'not_configured',
      );
    }
    expect(operationReadiness('grade_mapping', empty)).toEqual({
      status: 'not_configured',
      operation: 'grade_mapping',
      missing: ['grading_scale'],
    });
  });

  it('FR-001 names every missing authority for an official transcript', () => {
    const readiness = operationReadiness('official_transcript', {
      grading_scale: { version: 1 },
      gpa_rule: null,
    });
    expect(readiness).toEqual({
      status: 'not_configured',
      operation: 'official_transcript',
      missing: ['gpa_rule', 'issuer_schema', 'disclosure_policy'],
    });
  });

  it('FR-001 a null authority counts as not configured, never a default value', () => {
    expect(operationReadiness('fee', { fee_schedule: null }).status).toBe(
      'not_configured',
    );
  });

  it('FR-001 an operation is ready only when every authority it needs is configured', () => {
    expect(operationReadiness('official_transcript', fullyConfigured)).toEqual({
      status: 'ready',
    });
    expect(operationReadiness('fee', fullyConfigured)).toEqual({
      status: 'ready',
    });
  });

  it('FR-001 a fee is not required for a GPA and an unrelated fee does not unlock a transcript', () => {
    expect(
      operationReadiness('gpa', { grading_scale: {}, gpa_rule: {} }),
    ).toEqual({ status: 'ready' });
    expect(
      operationReadiness('official_transcript', { fee_schedule: {} }).status,
    ).toBe('not_configured');
  });
});
