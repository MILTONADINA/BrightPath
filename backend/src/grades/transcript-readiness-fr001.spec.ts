import { UnprocessableEntityException } from '@nestjs/common';
import { TranscriptReadinessService } from './transcript-readiness.service';
import { TranscriptReadinessController } from './transcript-readiness.controller';
import { TranscriptDocumentService } from './transcript-document.service';

/**
 * FR-001 / US-90.1 (BP-BLUEPRINT-0579-001): an institution with no versioned grading
 * scale, GPA rule, issuer schema, disclosure policy or fee schedule gets
 * "not configured" from the operation that needs it, and no official transcript is
 * read, built or audited. Exercised through the service, the document gate and the route.
 */

const TENANT = 'tenant-A';
const ISSUER = 'issuer-1';
const USER = 'registrar-1';
const STUDENT = '30000000-0000-4000-8000-000000000001';

type Stored = Record<
  string,
  { version_no?: number; schema_version?: number; issuer_id?: string } | null
>;

function setup(stored: Stored = {}) {
  const lookup = (model: string) =>
    jest.fn().mockImplementation(({ where }) => {
      expect(where.tenant_id).toBe(TENANT);
      return Promise.resolve(stored[model] ?? null);
    });
  const prisma = {
    grading_scale_versions: { findFirst: lookup('grading_scale_versions') },
    gpa_rule_versions: { findFirst: lookup('gpa_rule_versions') },
    transcript_issuer_schemas: {
      findFirst: lookup('transcript_issuer_schemas'),
    },
    transcript_disclosure_policies: {
      findFirst: lookup('transcript_disclosure_policies'),
    },
  };
  const readiness = new TranscriptReadinessService(prisma as never);
  const grades = { generateTranscript: jest.fn() };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const schemas = {
    findLatestApproved: jest.fn().mockResolvedValue(null),
  };
  const documents = new TranscriptDocumentService(
    grades as never,
    schemas as never,
    audit as never,
    readiness,
  );
  return { readiness, prisma, grades, audit, documents };
}

const fullyConfigured: Stored = {
  grading_scale_versions: { version_no: 1 },
  gpa_rule_versions: { version_no: 1 },
  transcript_issuer_schemas: { issuer_id: ISSUER, schema_version: 1 },
  transcript_disclosure_policies: { issuer_id: ISSUER, schema_version: 1 },
};

describe('FR-001 no inferred grading, transcript or fee authority', () => {
  it('FR-001 an empty tenant answers not_configured for every operation and names each missing authority', async () => {
    const { readiness } = setup();
    expect(await readiness.readiness(TENANT, 'grade_mapping')).toEqual({
      status: 'not_configured',
      operation: 'grade_mapping',
      missing: ['grading_scale'],
    });
    expect(await readiness.readiness(TENANT, 'gpa')).toEqual({
      status: 'not_configured',
      operation: 'gpa',
      missing: ['grading_scale', 'gpa_rule'],
    });
    expect(await readiness.readiness(TENANT, 'official_transcript')).toEqual({
      status: 'not_configured',
      operation: 'official_transcript',
      missing: [
        'grading_scale',
        'gpa_rule',
        'issuer_schema',
        'disclosure_policy',
      ],
    });
  });

  it('FR-001 an official transcript names only the authorities still missing', async () => {
    const { readiness } = setup({
      grading_scale_versions: { version_no: 1 },
      gpa_rule_versions: { version_no: 1 },
    });
    expect(
      await readiness.readiness(TENANT, 'official_transcript', ISSUER),
    ).toEqual({
      status: 'not_configured',
      operation: 'official_transcript',
      missing: ['issuer_schema', 'disclosure_policy'],
    });
  });

  it('FR-001 no fee schedule exists, so the fee operation is never inferred as ready', async () => {
    const { readiness } = setup(fullyConfigured);
    expect(await readiness.readiness(TENANT, 'fee')).toEqual({
      status: 'not_configured',
      operation: 'fee',
      missing: ['fee_schedule'],
    });
  });

  it('FR-001 an official transcript is ready only when every authority for the named issuer is configured', async () => {
    const { readiness, prisma } = setup(fullyConfigured);
    expect(
      await readiness.readiness(TENANT, 'official_transcript', ISSUER),
    ).toEqual({
      status: 'ready',
    });
    expect(prisma.transcript_issuer_schemas.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, issuer_id: ISSUER },
      }),
    );
    expect(
      prisma.transcript_disclosure_policies.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, issuer_id: ISSUER },
      }),
    );
  });

  it('FR-001 an official issuance is refused 422 before any transcript is read, built or audited', async () => {
    const { documents, grades, audit } = setup();
    const error = await documents
      .issueMinimizedDocument(TENANT, { userId: USER, roles: ['registrar'] }, {
        student_id: STUDENT,
        issuer_id: ISSUER,
        requested_fields: ['learner_name'],
      } as never)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'TRANSCRIPT.AUTHORITY.NOT_CONFIGURED',
        operation: 'official_transcript',
        missing: [
          'grading_scale',
          'gpa_rule',
          'issuer_schema',
          'disclosure_policy',
        ],
      },
    );
    expect(grades.generateTranscript).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-001 route: GET names the operation and the issuer for the authenticated tenant', async () => {
    const { readiness } = setup(fullyConfigured);
    const spy = jest
      .spyOn(readiness, 'readiness')
      .mockResolvedValue({ status: 'ready' });
    const controller = new TranscriptReadinessController(readiness);
    const req = { user: { tenant_id: TENANT, sub: USER } };
    await expect(
      controller.check(
        { operation: 'official_transcript' },
        { issuer_id: ISSUER },
        req as never,
      ),
    ).resolves.toEqual({ status: 'ready' });
    expect(spy).toHaveBeenCalledWith(TENANT, 'official_transcript', ISSUER);
  });
});

describe('BP-BLUEPRINT-0579-001 FR-001 versioned authority inputs are never inferred', () => {
  it('BP-BLUEPRINT-0579-001 FR-001 a scale without a GPA rule maps grades but refuses GPA, naming only the missing rule', async () => {
    const { readiness } = setup({ grading_scale_versions: { version_no: 3 } });
    expect(await readiness.readiness(TENANT, 'grade_mapping')).toEqual({
      status: 'ready',
    });
    expect(await readiness.readiness(TENANT, 'gpa')).toEqual({
      status: 'not_configured',
      operation: 'gpa',
      missing: ['gpa_rule'],
    });
  });

  it('BP-BLUEPRINT-0579-001 FR-001 assertReady refuses 422 for an unconfigured fee even when every other authority exists', async () => {
    const { readiness } = setup(fullyConfigured);
    const error = await readiness
      .assertReady(TENANT, 'fee')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'TRANSCRIPT.AUTHORITY.NOT_CONFIGURED',
        missing: ['fee_schedule'],
      },
    );
  });
});

describe('BP-BLUEPRINT-0579-001 US-90.1 a tenant with no rules infers no authority', () => {
  it('BP-BLUEPRINT-0579-001 US-90.1 a grade mapping, a GPA, an official transcript and a fee each answer not_configured, and the document gate builds nothing', async () => {
    const { readiness, prisma, grades, audit, documents } = setup();
    const answers = await Promise.all(
      (['grade_mapping', 'gpa', 'official_transcript', 'fee'] as const).map(
        (operation) => readiness.readiness(TENANT, operation, ISSUER),
      ),
    );
    expect(answers.map((a) => a.status)).toEqual([
      'not_configured',
      'not_configured',
      'not_configured',
      'not_configured',
    ]);
    // No 4.0 scale, no fee and no official transcript authority is inferred.
    expect(answers[0]).toMatchObject({ missing: ['grading_scale'] });
    expect(answers[1]).toMatchObject({
      missing: ['grading_scale', 'gpa_rule'],
    });
    expect(answers[2]).toMatchObject({
      missing: [
        'grading_scale',
        'gpa_rule',
        'issuer_schema',
        'disclosure_policy',
      ],
    });
    expect(answers[3]).toMatchObject({ missing: ['fee_schedule'] });
    // Every lookup was tenant-predicated (the fake asserts it) and found nothing.
    expect(prisma.grading_scale_versions.findFirst).toHaveBeenCalled();
    await expect(
      documents.issueMinimizedDocument(
        TENANT,
        { userId: USER, roles: ['registrar'] },
        {
          student_id: STUDENT,
          issuer_id: ISSUER,
          requested_fields: ['learner_name'],
        } as never,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(grades.generateTranscript).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });
});
