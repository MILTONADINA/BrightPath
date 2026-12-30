import { Test, TestingModule } from '@nestjs/testing';
import { GradesStudentReportService } from './grades-student-report.service';
import { GradesCrudService } from './grades-crud.service';
import { PrismaService } from '../prisma/prisma.service';
import { TranscriptIssuerSchemaService } from './transcript-issuer-schema.service';
import { TranscriptDocumentService } from './transcript-document.service';
import { TranscriptReadinessService } from './transcript-readiness.service';
import { TranscriptRecognitionReadService } from './transcript-recognition-read.service';
import { MinimizedTranscriptDto } from './dto/transcript-issuer.dto';
import { makeTable } from './transcript-issuer-key-fake.spec-helper';
import type { Row } from './transcript-issuer-key-fake.spec-helper';

const U = 'user-1';
const T = 'tenant-1';

// Join the literal SQL fragments of the Prisma.sql passed to $queryRaw so tests
// can lock the aggregate shape (AVG/SUM/GROUP BY, and crucially NO row cap).
const sqlOf = (mock: jest.Mock, i = 0) =>
  (mock.mock.calls[i][0] as { strings: string[] }).strings.join(' ');

describe('GradesStudentReportService', () => {
  let service: GradesStudentReportService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    grades: { findMany: jest.Mock; groupBy: jest.Mock };
    terms: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
  };
  const crud = {
    loadGradeRanges: jest.fn().mockResolvedValue(null),
    calculateLetterGrade: jest.fn((p: number) => (p >= 50 ? 'C' : 'F')),
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'student-1', organization_id: 'org-a' }),
      },
      grades: {
        // findMany must never be used on the aggregate path — it carried the
        // biased take:1000 cap. Kept only so tests can assert it is not called.
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      terms: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesStudentReportService,
        { provide: PrismaService, useValue: prisma },
        { provide: GradesCrudService, useValue: crud },
      ],
    }).compile();
    service = module.get(GradesStudentReportService);
  });

  afterEach(() => jest.clearAllMocks());

  it('gradeCard averages percentages per subject + overall', async () => {
    // One DB-side AVG row per subject (computed over the FULL grade set).
    prisma.$queryRaw.mockResolvedValueOnce([
      { subject_id: 's1', name: 'Math', avg_pct: 70 },
      { subject_id: 's2', name: 'English', avg_pct: 40 },
    ]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res.subjects).toEqual([
      { name: 'Math', score: 70, grade: 'C' },
      { name: 'English', score: 40, grade: 'F' },
    ]);
    expect(res.overallAverage).toBe(55); // (70 + 40) / 2
  });

  it('gradeCard aggregates DB-side over the FULL set with no row cap', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { subject_id: 's1', name: 'Math', avg_pct: 73.5 },
    ]);
    const res = await service.gradeCard(U, 'stu-1');
    // The DB average is used verbatim (rounded) — never a JS re-average of a
    // capped page, which is what take:1000 produced.
    expect(res.subjects[0].score).toBe(73.5);
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
    const sql = sqlOf(prisma.$queryRaw);
    expect(sql).toMatch(/AVG\(/);
    expect(sql).toMatch(/GROUP BY/i);
    expect(sql).not.toMatch(/LIMIT/i);
    // pct marks-fallback preserved DB-side (percentage NULL / max_marks 0).
    expect(sql).toMatch(/COALESCE\(g\.percentage/);
    expect(sql).toMatch(/max_marks > 0/);
  });

  it('gradeCard fails closed without a tenant (no query issued)', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.gradeCard(U, 'stu-1')).toEqual({
      subjects: [],
      overallAverage: 0,
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('gradeCard returns empty subjects + 0 average when no grades', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res).toEqual({ subjects: [], overallAverage: 0 });
  });

  it('gradeCard defaults a null subject name to "Subject"', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { subject_id: 's9', name: null, avg_pct: 0 },
    ]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res.subjects[0]).toMatchObject({ name: 'Subject', score: 0 });
  });

  it('subjectPerformance maps terms to slots and computes no class position (FR-001)', async () => {
    prisma.terms.findMany.mockResolvedValueOnce([{ id: 't1' }, { id: 't2' }]);
    // Per-(subject, term, section) sum+count rows from the DB-side aggregate.
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        subject_id: 's1',
        term_id: 't1',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 80,
        n: 1,
      },
      {
        subject_id: 's1',
        term_id: 't2',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 60,
        n: 1,
      },
    ]);
    const res = await service.subjectPerformance(U, 'stu-1');
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({
      subject: 'Math',
      term1: 80,
      term2: 60,
      term3: null,
      average: 70,
    });
    expect(res[0]).not.toHaveProperty('position');
    // FR-001: no peer-cohort lookup exists any more; it served only ranking.
    expect(prisma.grades.groupBy).not.toHaveBeenCalled();
  });

  it('subjectPerformance averages the FULL term/subject set DB-side (no row cap)', async () => {
    prisma.terms.findMany.mockResolvedValueOnce([
      { id: 't1' },
      { id: 't2' },
      { id: 't3' },
    ]);
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        subject_id: 's1',
        term_id: 't1',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 170,
        n: 2,
      },
      {
        subject_id: 's1',
        term_id: 't2',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 60,
        n: 1,
      },
    ]);
    const res = await service.subjectPerformance(U, 'stu-1');
    // term1 averages BOTH rows of the term (170/2 = 85), not a sampled row.
    expect(res[0].term1).toBe(85);
    expect(res[0].term2).toBe(60);
    // overall is row-weighted across all 3 rows: 230/3 = 76.67.
    expect(res[0].average).toBe(76.67);
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
    const sql = sqlOf(prisma.$queryRaw);
    expect(sql).toMatch(/SUM\(/);
    expect(sql).toMatch(/COUNT\(\*\)/);
    expect(sql).toMatch(/GROUP BY g\.subject_id, g\.term_id/);
    expect(sql).not.toMatch(/LIMIT/i);
  });

  it('subjectPerformance returns [] with no grades / no tenant', async () => {
    expect(await service.subjectPerformance(U, 'stu-1')).toEqual([]);
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.subjectPerformance(U, 'stu-1')).toEqual([]);
  });

  it('subjectPerformance leaves later-term slots null and ignores unmapped terms', async () => {
    // Only one term mapped to slot 0; the t-unmapped cell has no slot (its rows
    // still feed the subject overall, matching the prior avg(all) semantics).
    prisma.terms.findMany.mockResolvedValueOnce([{ id: 't1' }]);
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        subject_id: 's1',
        term_id: 't1',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 80,
        n: 1,
      },
      {
        subject_id: 's1',
        term_id: 't-unmapped',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 50,
        n: 1,
      },
    ]);
    const res = await service.subjectPerformance(U, 'stu-1');
    expect(res[0]).toMatchObject({
      subject: 'Math',
      term1: 80,
      term2: null,
      term3: null,
    });
    expect(res[0]).not.toHaveProperty('position');
  });

  it('subjectPerformance defaults a null subject name to "Subject"', async () => {
    prisma.terms.findMany.mockResolvedValueOnce([{ id: 't1' }]);
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        subject_id: 's2',
        term_id: 't1',
        class_section_id: 'cs2',
        name: null,
        sum_pct: 70,
        n: 1,
      },
    ]);
    const res = await service.subjectPerformance(U, 'stu-1');
    expect(res[0].subject).toBe('Subject');
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.6 (BP-BLUEPRINT-0584-001). The student report that
 * leaves as a transcript document is built by TranscriptDocumentService: it carries
 * only fields that are both requested and allowed by the issuer's latest APPROVED
 * schema; sensitive extras are omitted and named in the audit, the source record is
 * not mutated, and without an approved schema no document is produced.
 */
describe('GradesStudentReportService minimization', () => {
  const TENANT = 'tenant-A';
  const ISSUER = 'uni-issuer-1';
  const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
  const CALLER = { userId: 'registrar-1', roles: ['REGISTRAR'] };

  function documents(schemaRow: Record<string, unknown> | null) {
    const sourceRecord = {
      student: {
        first_name: 'Ada',
        last_name: 'Obi',
        admission_number: 'ADM-1',
        national_id: 'NID-99',
        date_of_birth: '2008-02-14',
        health_note: 'asthma',
      },
      generatedAt: new Date('2026-11-10T09:00:00.000Z'),
      history: [{ termName: 'Term 1', subjects: [] }],
    };
    const ready = (value: unknown) => jest.fn().mockResolvedValue(value);
    const prisma = {
      transcript_issuer_schemas: { findFirst: ready(schemaRow) },
      grading_scale_versions: { findFirst: ready({ version_no: 1 }) },
      gpa_rule_versions: { findFirst: ready({ version_no: 1 }) },
      transcript_disclosure_policies: {
        findFirst: ready({ issuer_id: ISSUER, schema_version: 1 }),
      },
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const grades = {
      generateTranscript: jest.fn().mockResolvedValue(sourceRecord),
    };
    const service = new TranscriptDocumentService(
      grades as never,
      new TranscriptIssuerSchemaService(prisma as never, audit as never),
      audit as never,
      new TranscriptReadinessService(prisma as never),
    );
    return { service, sourceRecord, audit, grades };
  }
  const request = (requested_fields: string[]) =>
    ({
      student_id: STUDENT,
      issuer_id: ISSUER,
      requested_fields,
    }) as MinimizedTranscriptDto;

  it('BP-BLUEPRINT-0584-AC-001 minimizes the transcript to the approved issuer schema fields', async () => {
    const env = documents({
      id: 's1',
      tenant_id: TENANT,
      issuer_id: ISSUER,
      schema_version: 1,
      allowed_fields: ['learner_name', 'student_number', 'courses'],
    });
    const before = JSON.stringify(env.sourceRecord);
    const result = await env.service.issueMinimizedDocument(
      TENANT,
      CALLER,
      request([
        'learner_name',
        'student_number',
        'national_id',
        'date_of_birth',
        'health_note',
        'issue_date',
      ]),
    );
    expect(Object.keys(result.document).sort()).toEqual([
      'learner_name',
      'student_number',
    ]);
    expect(result.document).toEqual({
      learner_name: 'Ada Obi',
      student_number: 'ADM-1',
    });
    expect(result.omitted_fields).toEqual([
      'date_of_birth',
      'health_note',
      'issue_date',
      'national_id',
    ]);
    expect(JSON.stringify(result.document)).not.toContain('NID-99');
    // The database copy keeps every field.
    expect(JSON.stringify(env.sourceRecord)).toBe(before);
    expect(env.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'READ',
        resourceType: 'TranscriptDocument',
        changes: expect.objectContaining({
          issuer_id: ISSUER,
          schema_version: 1,
          omitted_fields: result.omitted_fields,
        }),
      }),
    );

    // No approved schema: refused before any grade read.
    const none = documents(null);
    await expect(
      none.service.issueMinimizedDocument(
        TENANT,
        CALLER,
        request(['learner_name']),
      ),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.AUTHORITY.NOT_CONFIGURED' },
    });
    expect(none.grades.generateTranscript).not.toHaveBeenCalled();

    // An approved schema cannot widen the document with an uncatalogued field.
    const widened = documents({
      id: 's2',
      tenant_id: TENANT,
      issuer_id: ISSUER,
      schema_version: 2,
      allowed_fields: ['learner_name', 'national_id'],
    });
    await expect(
      widened.service.issueMinimizedDocument(
        TENANT,
        CALLER,
        request(['national_id']),
      ),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.SCHEMA.INVALID' },
    });
    expect(widened.grades.generateTranscript).not.toHaveBeenCalled();
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.13 (BP-BLUEPRINT-0591-001). A recognition field (an
 * honours label) reaches a transcript only when an approved award decision with granted
 * consent exists AND the issuer's disclosure policy names that exact field. Otherwise the
 * award stays a private projection, withheld with its reason, and the minimized
 * transcript document can never carry it as a field of its own.
 */
describe('GradesStudentReportService recognition field', () => {
  const TENANT = 'tenant-A';
  const SCHOOL = 'school-1';
  const REGISTRAR = 'registrar-1';
  const ISSUER = 'uni-issuer-1';
  const STUDENT = '30000000-0000-4000-8000-000000000051';
  const REQUEST = '40000000-0000-4000-8000-000000000051';

  function recognitionEnv(
    awards: Row[],
    policy: { disclosed_recognition_fields: string[] } | null,
  ) {
    let seq = 0;
    const db: Row = {
      user_roles: makeTable([
        {
          user_id: REGISTRAR,
          tenant_id: TENANT,
          role: 'registrar',
          organization_id: SCHOOL,
        },
      ]),
      transcript_requests: makeTable([
        {
          id: REQUEST,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: STUDENT,
        },
      ]),
      transcript_award_decisions: makeTable(
        awards.map((a) => ({
          tenant_id: TENANT,
          student_id: STUDENT,
          recorded_seq: ++seq,
          ...a,
        })),
      ),
      transcript_disclosure_policies: makeTable(
        policy
          ? [
              {
                tenant_id: TENANT,
                issuer_id: ISSUER,
                schema_version: 1,
                ...policy,
              },
            ]
          : [],
      ),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const service = new TranscriptRecognitionReadService(
      db as never,
      audit as never,
    );
    return {
      audit,
      read: () =>
        service.recognitionFieldsForRequest(REQUEST, TENANT, ISSUER, REGISTRAR),
    };
  }
  const honours = (status: string, consent: string) => ({
    award_code: 'HONOURS',
    status,
    consent,
  });

  it('BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit', async () => {
    const cases: Array<
      [
        Row[],
        { disclosed_recognition_fields: string[] } | null,
        string[],
        string | null,
      ]
    > = [
      // Held award, but the issuer policy does not disclose it.
      [
        [honours('approved', 'granted')],
        { disclosed_recognition_fields: [] },
        [],
        'disclosure_not_authorized',
      ],
      // Held award, no issuer policy at all.
      [[honours('approved', 'granted')], null, [], 'policy_not_configured'],
      // Policy discloses it, but the award is only pending.
      [
        [honours('pending', 'granted')],
        { disclosed_recognition_fields: ['HONOURS'] },
        [],
        'no_approved_award',
      ],
      // Policy discloses it, award approved, consent never recorded.
      [
        [honours('approved', 'not_recorded')],
        { disclosed_recognition_fields: ['HONOURS'] },
        [],
        'consent_not_granted',
      ],
      // Award and issuer disclosure both permit.
      [
        [honours('approved', 'granted')],
        { disclosed_recognition_fields: ['HONOURS'] },
        ['HONOURS'],
        null,
      ],
    ];
    for (const [awards, policy, published, reason] of cases) {
      const env = recognitionEnv(awards, policy);
      const result = await env.read();
      expect(result.published).toEqual(published);
      if (reason) {
        expect(result.withheld).toEqual([{ award_code: 'HONOURS', reason }]);
      } else {
        expect(result.withheld).toEqual([]);
      }
      expect(env.audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          action: 'READ',
          resourceType: 'TranscriptRecognitionFields',
          resourceId: REQUEST,
        }),
      );
    }

    // The minimized transcript document has no recognition field of its own: even an
    // explicit request for an honours field is omitted.
    const prisma = {
      transcript_issuer_schemas: {
        findFirst: jest.fn().mockResolvedValue({
          issuer_id: ISSUER,
          schema_version: 1,
          allowed_fields: ['learner_name'],
        }),
      },
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const documents = new TranscriptDocumentService(
      {
        generateTranscript: jest.fn().mockResolvedValue({
          student: {
            first_name: 'Ada',
            last_name: 'Obi',
            admission_number: 'ADM-1',
          },
          generatedAt: new Date('2026-11-10T09:00:00.000Z'),
          history: [],
        }),
      } as never,
      new TranscriptIssuerSchemaService(prisma as never, audit as never),
      audit as never,
      { assertReady: jest.fn().mockResolvedValue(undefined) } as never,
    );
    const document = await documents.issueMinimizedDocument(
      TENANT,
      { userId: REGISTRAR, roles: ['REGISTRAR'] },
      {
        student_id: STUDENT,
        issuer_id: ISSUER,
        requested_fields: ['learner_name', 'honours', 'HONOURS'],
      } as MinimizedTranscriptDto,
    );
    expect(document.document).toEqual({ learner_name: 'Ada Obi' });
    expect(document.omitted_fields).toEqual(['HONOURS', 'honours']);
  });
});
