import {
  assertApprovedIssuerSchema,
  minimizeTranscriptDocument,
  TranscriptMinimizationError,
  type ApprovedIssuerSchema,
} from './transcript-minimization.helper';

/**
 * FR-011 / US-90.6 (BP-BLUEPRINT-0584-001): the transcript document contains
 * only the approved issuer-schema fields; sensitive database fields that the
 * schema does not allow are omitted, and the database record keeps them.
 */
describe('FR-011 transcript minimization under the approved issuer schema', () => {
  const approved: ApprovedIssuerSchema = {
    issuer_id: 'issuer-1',
    schema_version: 1,
    allowed_fields: [
      'learner_name',
      'student_number',
      'cumulative_gpa',
      'issue_date',
    ],
  };

  const dbRow = (): Record<string, unknown> => ({
    learner_name: 'Amina Otieno',
    student_number: 'S-1001',
    cumulative_gpa: '3.80',
    issue_date: '2026-11-10',
    national_id: '12345678',
    date_of_birth: '2008-02-01',
    guardian_contact: '+254700000000',
  });

  it('FR-011 omits sensitive fields the issuer requests beyond its approved schema', () => {
    const result = minimizeTranscriptDocument({
      source: dbRow(),
      approvedSchema: approved,
      requestedFields: [
        'learner_name',
        'national_id',
        'date_of_birth',
        'guardian_contact',
      ],
    });

    expect(result.document).toEqual({ learner_name: 'Amina Otieno' });
    expect(result.omitted_fields).toEqual([
      'date_of_birth',
      'guardian_contact',
      'national_id',
    ]);
  });

  it('FR-011 never mutates the source record: the database keeps the sensitive fields', () => {
    const source = dbRow();
    minimizeTranscriptDocument({
      source,
      approvedSchema: approved,
      requestedFields: ['national_id'],
    });

    expect(source.national_id).toBe('12345678');
    expect(source.date_of_birth).toBe('2008-02-01');
  });

  it('FR-011 includes only fields that are both requested and approved', () => {
    const result = minimizeTranscriptDocument({
      source: dbRow(),
      approvedSchema: approved,
      requestedFields: ['cumulative_gpa', 'issue_date'],
    });

    expect(Object.keys(result.document).sort()).toEqual([
      'cumulative_gpa',
      'issue_date',
    ]);
    expect(result.omitted_fields).toEqual([]);
  });

  it('FR-011 refuses to build a transcript when no approved issuer schema is configured', () => {
    expect(() =>
      minimizeTranscriptDocument({
        source: dbRow(),
        approvedSchema: null,
        requestedFields: ['learner_name'],
      }),
    ).toThrow(TranscriptMinimizationError);
    try {
      assertApprovedIssuerSchema(undefined);
    } catch (error) {
      expect((error as TranscriptMinimizationError).code).toBe(
        'TRANSCRIPT.ISSUER.NOT_CONFIGURED',
      );
    }
  });

  it('FR-011 refuses an approved schema that names an uncatalogued field', () => {
    const widened: ApprovedIssuerSchema = {
      ...approved,
      allowed_fields: ['learner_name', 'national_id'],
    };
    try {
      assertApprovedIssuerSchema(widened);
      throw new Error('expected a refusal');
    } catch (error) {
      expect((error as TranscriptMinimizationError).code).toBe(
        'TRANSCRIPT.SCHEMA.INVALID',
      );
      expect((error as Error).message).toContain('national_id');
    }
  });
});
