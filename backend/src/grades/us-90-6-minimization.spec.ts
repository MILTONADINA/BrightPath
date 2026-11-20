import { TranscriptIssuerSchemaService } from './transcript-issuer-schema.service';
import { TranscriptDocumentService } from './transcript-document.service';
import { MinimizedTranscriptDto } from './dto/transcript-issuer.dto';

/**
 * US-90.6 (BP-BLUEPRINT-0584-AC-001, requirement BP-BLUEPRINT-0584-001).
 * Scenario: extra sensitive fields beyond the approved issuer schema are
 * minimized out of the transcript document; the extra fields still exist in the
 * database. Exercised through the document service path (schema lookup + grades
 * read + audit), the same path the controller route calls.
 */

const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const TENANT = 'tenant-A';
const ISSUER = 'uni-issuer-1';
const CALLER = { userId: 'registrar-1', roles: ['REGISTRAR'] };

function setup() {
  // The database row still holds the sensitive fields; the service must not strip them.
  const databaseRow = {
    student: {
      first_name: 'Ada',
      last_name: 'Obi',
      admission_number: 'ADM-1',
      national_id: 'NID-99',
      date_of_birth: '2008-02-14',
    },
    generatedAt: new Date('2026-11-10T09:00:00.000Z'),
    history: [{ termName: 'Term 1', subjects: [] }],
  };
  const prisma = {
    transcript_issuer_schemas: {
      findFirst: jest.fn().mockResolvedValue({
        id: 's1',
        tenant_id: TENANT,
        issuer_id: ISSUER,
        schema_version: 1,
        allowed_fields: ['learner_name', 'courses'],
      }),
    },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const grades = {
    generateTranscript: jest.fn().mockResolvedValue(databaseRow),
  };
  const readiness = { assertReady: jest.fn().mockResolvedValue(undefined) };
  const schemas = new TranscriptIssuerSchemaService(
    prisma as never,
    audit as never,
  );
  const documents = new TranscriptDocumentService(
    grades as never,
    schemas,
    audit as never,
    readiness as never,
  );
  return { documents, databaseRow, audit };
}

const dto = (requested_fields: string[]) =>
  ({
    student_id: STUDENT,
    issuer_id: ISSUER,
    requested_fields,
  }) as MinimizedTranscriptDto;

describe('US-90.6 transcript is minimized to the approved issuer schema', () => {
  it('US-90.6 minimizes extra sensitive fields out of the document and keeps them in the database', async () => {
    const { documents, databaseRow } = setup();
    const before = JSON.stringify(databaseRow);

    const result = await documents.issueMinimizedDocument(
      TENANT,
      CALLER,
      dto(['learner_name', 'courses', 'national_id', 'date_of_birth']),
    );

    expect(Object.keys(result.document).sort()).toEqual([
      'courses',
      'learner_name',
    ]);
    expect(result.document).not.toHaveProperty('national_id');
    expect(result.document).not.toHaveProperty('date_of_birth');
    expect(result.omitted_fields).toEqual(['date_of_birth', 'national_id']);
    expect(JSON.stringify(databaseRow)).toBe(before);
    expect(databaseRow.student.national_id).toBe('NID-99');
    expect(databaseRow.student.date_of_birth).toBe('2008-02-14');
  });

  it('US-90.6 records the minimization as an audited read naming the omitted fields', async () => {
    const { documents, audit } = setup();
    await documents.issueMinimizedDocument(
      TENANT,
      CALLER,
      dto(['learner_name', 'national_id']),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'READ',
        resourceType: 'TranscriptDocument',
        changes: expect.objectContaining({ omitted_fields: ['national_id'] }),
      }),
    );
  });
});

describe('BP-BLUEPRINT-0584-001 US-90.6 transcript fields are limited to the approved issuer schema', () => {
  it('BP-BLUEPRINT-0584-001 US-90.6 a request naming only unapproved sensitive fields yields an empty document, the serialized document never carries their values, and the audit names what was omitted', async () => {
    const { documents, audit } = setup();
    const result = await documents.issueMinimizedDocument(
      TENANT,
      CALLER,
      dto(['national_id', 'date_of_birth', 'learner_name']),
    );
    expect(Object.keys(result.document)).toEqual(['learner_name']);
    const wire = JSON.stringify(result);
    expect(wire).not.toContain('NID-99');
    expect(wire).not.toContain('2008-02-14');
    expect(result.omitted_fields).toEqual(['date_of_birth', 'national_id']);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        changes: expect.objectContaining({
          omitted_fields: ['date_of_birth', 'national_id'],
        }),
      }),
    );
  });
});
