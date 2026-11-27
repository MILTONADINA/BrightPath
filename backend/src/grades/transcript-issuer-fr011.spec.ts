import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { TranscriptIssuerSchemaService } from './transcript-issuer-schema.service';
import { TranscriptDocumentService } from './transcript-document.service';
import { TranscriptIssuerController } from './transcript-issuer.controller';
import {
  ApproveIssuerSchemaDto,
  MinimizedTranscriptDto,
} from './dto/transcript-issuer.dto';

/**
 * FR-011 / US-90.6 (BP-BLUEPRINT-0584-001). The transcript document carries only the
 * fields an approved issuer schema allows; the source record is never mutated; no
 * approved schema means no document. Exercised through the services and controller.
 */

const INTENT = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const TENANT = 'tenant-A';
const USER = 'admin-1';
const ISSUER = 'uni-issuer-1';
const CALLER = { userId: USER, roles: ['ADMIN'] };

const transcriptFixture = () => ({
  student: {
    first_name: 'Ada',
    last_name: 'Obi',
    admission_number: 'ADM-1',
    national_id: 'NID-99',
  },
  generatedAt: new Date('2026-11-10T09:00:00.000Z'),
  history: [{ termName: 'Term 1', subjects: [] }],
  cumulativeAverage: 70,
});

function setup(
  opts: {
    approved?: { allowed_fields: string[]; schema_version?: number } | null;
    replay?: Record<string, unknown> | null;
    transcript?: ReturnType<typeof transcriptFixture>;
  } = {},
) {
  const tx = {
    transcript_issuer_schemas: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 's1', ...data }),
        ),
    },
  };
  const prisma = {
    transcript_issuer_schemas: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.intent_id) return Promise.resolve(opts.replay ?? null);
        if (opts.approved === null) return Promise.resolve(null);
        const approved = opts.approved ?? {
          allowed_fields: ['learner_name', 'issue_date'],
        };
        return Promise.resolve({
          id: 's1',
          tenant_id: TENANT,
          issuer_id: ISSUER,
          schema_version: approved.schema_version ?? 1,
          allowed_fields: approved.allowed_fields,
        });
      }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const transcript = opts.transcript ?? transcriptFixture();
  const grades = {
    generateTranscript: jest.fn().mockResolvedValue(transcript),
  };
  const schemas = new TranscriptIssuerSchemaService(
    prisma as never,
    audit as never,
  );
  const readiness = { assertReady: jest.fn().mockResolvedValue(undefined) };
  const documents = new TranscriptDocumentService(
    grades as never,
    schemas,
    audit as never,
    readiness as never,
  );
  return { schemas, documents, tx, audit, grades, transcript, prisma };
}

const approveDto = (allowed_fields: string[]) =>
  ({
    intent_id: INTENT,
    issuer_id: ISSUER,
    allowed_fields,
  }) as ApproveIssuerSchemaDto;
const minimizedDto = (requested_fields: string[]) =>
  ({
    student_id: STUDENT,
    issuer_id: ISSUER,
    requested_fields,
  }) as MinimizedTranscriptDto;

describe('FR-011 transcript document is minimized to the approved issuer schema', () => {
  it('FR-011 approves a catalogue-only allowlist as version 1 with audit in the same transaction', async () => {
    const { schemas, tx, audit } = setup();
    const row = await schemas.approveSchema(
      TENANT,
      USER,
      approveDto(['learner_name', 'courses']),
    );
    expect(row).toMatchObject({
      schema_version: 1,
      tenant_id: TENANT,
      issuer_id: ISSUER,
    });
    expect(
      tx.transcript_issuer_schemas.create.mock.calls[0][0].data.allowed_fields,
    ).toEqual(['learner_name', 'courses']);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'CREATE',
        resourceType: 'TranscriptIssuerSchema',
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-011 refuses an allowlist naming an uncatalogued field and writes nothing', async () => {
    const { schemas, tx, audit } = setup();
    await expect(
      schemas.approveSchema(
        TENANT,
        USER,
        approveDto(['learner_name', 'national_id']),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(tx.transcript_issuer_schemas.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-011 replays the same approval intent without a new schema version', async () => {
    const { schemas, tx } = setup({
      replay: { issuer_id: ISSUER, schema_version: 1 },
    });
    await schemas.approveSchema(TENANT, USER, approveDto(['learner_name']));
    expect(tx.transcript_issuer_schemas.create).not.toHaveBeenCalled();
  });

  it('FR-011 refuses reuse of an approval intent for a different issuer', async () => {
    const { schemas } = setup({
      replay: { issuer_id: 'other-issuer', schema_version: 1 },
    });
    await expect(
      schemas.approveSchema(TENANT, USER, approveDto(['learner_name'])),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-011 omits a field the approved schema does not allow, names it, and audits the release', async () => {
    const { documents, audit, grades } = setup({
      approved: { allowed_fields: ['learner_name', 'courses', 'issue_date'] },
    });
    const result = await documents.issueMinimizedDocument(
      TENANT,
      CALLER,
      minimizedDto([
        'learner_name',
        'courses',
        'national_id',
        'cumulative_gpa',
      ]),
    );
    expect(result.document).toEqual({
      learner_name: 'Ada Obi',
      courses: [{ termName: 'Term 1', subjects: [] }],
    });
    expect(result.document).not.toHaveProperty('national_id');
    expect(result.omitted_fields).toEqual(['cumulative_gpa', 'national_id']);
    expect(grades.generateTranscript).toHaveBeenCalledWith(
      STUDENT,
      TENANT,
      CALLER,
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'READ',
        resourceType: 'TranscriptDocument',
        changes: expect.objectContaining({
          omitted_fields: ['cumulative_gpa', 'national_id'],
        }),
      }),
    );
  });

  it('FR-011 never mutates the source transcript record', async () => {
    const { documents, transcript } = setup();
    const before = JSON.stringify(transcript);
    await documents.issueMinimizedDocument(
      TENANT,
      CALLER,
      minimizedDto(['learner_name', 'student_number']),
    );
    expect(JSON.stringify(transcript)).toBe(before);
    expect(transcript.student.national_id).toBe('NID-99');
  });

  it('FR-011 refuses a document when no approved schema is configured, before reading grades', async () => {
    const { documents, grades } = setup({ approved: null });
    const error = await documents
      .issueMinimizedDocument(TENANT, CALLER, minimizedDto(['learner_name']))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'TRANSCRIPT.ISSUER.NOT_CONFIGURED',
      },
    );
    expect(grades.generateTranscript).not.toHaveBeenCalled();
  });

  it('FR-011 looks up the approved schema only within the caller tenant', async () => {
    const { documents, prisma } = setup();
    await documents.issueMinimizedDocument(
      TENANT,
      CALLER,
      minimizedDto(['learner_name']),
    );
    expect(prisma.transcript_issuer_schemas.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, issuer_id: ISSUER },
      }),
    );
  });

  it('FR-011 route: approve and issue pass the authenticated tenant and actor to the services', async () => {
    const { schemas, documents } = setup();
    const approve = jest
      .spyOn(schemas, 'approveSchema')
      .mockResolvedValue({ schema_version: 1 } as never);
    const issue = jest
      .spyOn(documents, 'issueMinimizedDocument')
      .mockResolvedValue({} as never);
    const controller = new TranscriptIssuerController(schemas, documents);
    const req = {
      user: { tenant_id: TENANT, sub: USER },
      authorizedRoles: ['ADMIN'],
    };
    await controller.approveSchema(approveDto(['learner_name']), req as never);
    await controller.issueMinimized(
      minimizedDto(['learner_name']),
      req as never,
    );
    expect(approve).toHaveBeenCalledWith(TENANT, USER, expect.any(Object));
    expect(issue).toHaveBeenCalledWith(
      TENANT,
      { userId: USER, roles: ['ADMIN'] },
      expect.any(Object),
    );
  });
});

describe('BP-BLUEPRINT-0584-001 FR-011 only approved-schema fields reach the document', () => {
  it('BP-BLUEPRINT-0584-001 FR-011 a database-held national_id never appears anywhere in the serialized document, even when requested and when the schema is widest', async () => {
    const { documents, transcript } = setup({
      approved: {
        allowed_fields: [
          'learner_name',
          'student_number',
          'courses',
          'issue_date',
        ],
      },
    });
    const result = await documents.issueMinimizedDocument(
      TENANT,
      CALLER,
      minimizedDto([
        'learner_name',
        'student_number',
        'courses',
        'issue_date',
        'national_id',
        'date_of_birth',
        'medical_notes',
      ]),
    );
    expect(JSON.stringify(result)).not.toContain('NID-99');
    expect(Object.keys(result.document).sort()).toEqual([
      'courses',
      'issue_date',
      'learner_name',
      'student_number',
    ]);
    expect(result.omitted_fields).toEqual([
      'date_of_birth',
      'medical_notes',
      'national_id',
    ]);
    // The database record keeps the field it was asked to omit.
    expect(transcript.student.national_id).toBe('NID-99');
  });

  it('BP-BLUEPRINT-0584-001 FR-011 a schema that allows nothing yields an empty document and names every requested field as omitted', async () => {
    const { documents } = setup({ approved: { allowed_fields: [] } });
    const result = await documents.issueMinimizedDocument(
      TENANT,
      CALLER,
      minimizedDto(['learner_name', 'courses']),
    );
    expect(result.document).toEqual({});
    expect(result.omitted_fields).toEqual(['courses', 'learner_name']);
  });

  it('BP-BLUEPRINT-0584-001 FR-011 a field the schema allows but nobody requested is not added to the document', async () => {
    const { documents } = setup({
      approved: { allowed_fields: ['learner_name', 'student_number'] },
    });
    const result = await documents.issueMinimizedDocument(
      TENANT,
      CALLER,
      minimizedDto(['learner_name']),
    );
    expect(result.document).toEqual({ learner_name: 'Ada Obi' });
    expect(result.omitted_fields).toEqual([]);
  });

  it('BP-BLUEPRINT-0584-001 FR-011 a stored schema that names an uncatalogued sensitive field is refused 422 at issue time and nothing is read', async () => {
    const { documents, grades } = setup({
      approved: { allowed_fields: ['learner_name', 'national_id'] },
    });
    const error = await documents
      .issueMinimizedDocument(TENANT, CALLER, minimizedDto(['national_id']))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(grades.generateTranscript).not.toHaveBeenCalled();
  });
});
