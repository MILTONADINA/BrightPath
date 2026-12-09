import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
  BadRequestException,
} from '@nestjs/common';
import { ExportGradesController } from './export-grades.controller';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { TranscriptIssuerController } from '../grades/transcript-issuer.controller';
import { TranscriptIssuerSchemaService } from '../grades/transcript-issuer-schema.service';
import { TranscriptDocumentService } from '../grades/transcript-document.service';
import { TranscriptReadinessService } from '../grades/transcript-readiness.service';
import { ExportLifecycleGuard } from './export-lifecycle-guard';

const STUDENT_ID = '11111111-1111-4111-8111-111111111111';
const TERM_ID = '22222222-2222-4222-9222-222222222222';
const exportQuery = {
  purpose: 'report.card',
  recipient_id: '44444444-4444-4444-8444-444444444444',
};
// FR-004 / FR-006 (feature 74): the handler reads only behind the
// ExportLifecycleGuard grant (one school, purpose allowlist columns).
const GRANT_ORG = '33333333-3333-4333-8333-333333333333';
const GRANT_COLUMNS = ['subject_name', 'score', 'grade', 'comments'];
const gradesGrant = (organizationId = GRANT_ORG) => ({
  dataset: 'grades' as const,
  purpose: 'report.card',
  recipientId: '44444444-4444-4444-8444-444444444444',
  organizationId,
  columns: GRANT_COLUMNS,
});
/** The inner student embed of an in-tenant, in-grant-school grade row. */
const IN_LEAF = { organization_id: GRANT_ORG, tenant_id: 'tenant-1' };

describe('ExportGradesController', () => {
  let controller: ExportGradesController;
  let exportService: { exportGrades: jest.Mock };
  let supabase: { getClient: jest.Mock };
  let chain: {
    select: jest.Mock;
    eq: jest.Mock;
    is: jest.Mock;
    in: jest.Mock;
    order: jest.Mock;
    range: jest.Mock;
  };
  let res: {
    status: jest.Mock;
    json: jest.Mock;
    setHeader: jest.Mock;
    send: jest.Mock;
  };

  const buildRes = () => {
    const r: any = {};
    r.status = jest.fn().mockReturnValue(r);
    r.json = jest.fn().mockReturnValue(r);
    r.setHeader = jest.fn();
    r.send = jest.fn();
    return r;
  };

  const buildReq = (
    tenantId: string | null = 'tenant-1',
    organizationScope: unknown = { tenantWide: true, organizationIds: [] },
  ) =>
    ({
      user: { tenant_id: tenantId },
      organizationScope,
      exportLifecycle: gradesGrant(),
    }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    chain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      is: jest.fn().mockReturnThis(),
      in: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn().mockReturnThis(),
    } as any;
    Object.assign(chain, {
      then: undefined, // PostgREST chains await directly
    });
    const fromBuilder = {
      select: jest.fn().mockReturnValue(chain),
    };
    supabase = {
      getClient: jest
        .fn()
        .mockReturnValue({ from: jest.fn().mockReturnValue(fromBuilder) }),
    };
    exportService = {
      exportGrades: jest.fn().mockResolvedValue({
        data: Buffer.from('csv-bytes'),
        mimeType: 'text/csv',
        extension: 'csv',
      }),
    };
    res = buildRes();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ExportGradesController],
      providers: [
        { provide: DataExportService, useValue: exportService },
        { provide: SupabaseService, useValue: supabase },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      // FR-004/FR-006 lifecycle refusal is proven in its own guard spec;
      // this spec exercises the handler behind an admitting guard.
      .overrideGuard(ExportLifecycleGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ExportGradesController);
  });

  it('exports grades and writes the response with correct headers', async () => {
    // Make the chain itself thenable so `await query` resolves to data/error
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [
          {
            marks_obtained: 85,
            letter_grade: 'A',
            remarks: 'Great work',
            subjects: { name: 'Math' },
            students: IN_LEAF,
          },
        ],
        error: null,
      });

    await controller.exportGrades(
      'csv',
      { ...exportQuery, studentId: STUDENT_ID, termId: TERM_ID },
      buildReq(),
      res as any,
    );

    // Mandatory tenant scope is always applied first.
    expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    expect(chain.eq).toHaveBeenCalledWith('student_id', STUDENT_ID);
    expect(chain.eq).toHaveBeenCalledWith('term_id', TERM_ID);
    expect(chain.eq).toHaveBeenCalledWith(
      'students.organization_id',
      GRANT_ORG,
    );
    // R19-03: tombstoned grades must never reach an official export.
    expect(chain.is).toHaveBeenCalledWith('deleted_at', null);
    expect(exportService.exportGrades).toHaveBeenCalledWith(
      [
        {
          subject_name: 'Math',
          score: 85,
          grade: 'A',
          comments: 'Great work',
        },
      ],
      'csv',
      undefined,
      GRANT_COLUMNS,
    );
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv');
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      expect.stringMatching(
        /^attachment; filename="grades-\d+\.csv"; filename\*=UTF-8''grades-\d+\.csv$/,
      ),
    );
    expect(res.send).toHaveBeenCalledWith(Buffer.from('csv-bytes'));
  });

  it('fails closed with ForbiddenException when tenant context is missing', async () => {
    await expect(
      controller.exportGrades(
        'csv',
        { ...exportQuery, studentId: STUDENT_ID, termId: TERM_ID },
        buildReq(null),
        res as any,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // Never run an unscoped query when tenant is missing.
    expect(supabase.getClient).not.toHaveBeenCalled();
    expect(exportService.exportGrades).not.toHaveBeenCalled();
  });

  it('rejects a malformed studentId with a 400 before touching the DB', async () => {
    await expect(
      controller.exportGrades(
        'csv',
        { ...exportQuery, studentId: 'not-a-uuid', termId: TERM_ID },
        buildReq(),
        res as any,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    // No opaque 500: the invalid id never reaches the Supabase query.
    expect(supabase.getClient).not.toHaveBeenCalled();
    expect(exportService.exportGrades).not.toHaveBeenCalled();
  });

  it('rejects a malformed termId with a 400 before touching the DB', async () => {
    await expect(
      controller.exportGrades(
        'csv',
        { ...exportQuery, studentId: STUDENT_ID, termId: 'not-a-uuid' },
        buildReq(),
        res as any,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(supabase.getClient).not.toHaveBeenCalled();
    expect(exportService.exportGrades).not.toHaveBeenCalled();
  });

  it('throws a scrubbed InternalServerErrorException when supabase query errors (no raw leak)', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({ data: null, error: { message: 'permission denied' } });

    await expect(
      controller.exportGrades(
        'csv',
        { ...exportQuery, studentId: STUDENT_ID, termId: TERM_ID },
        buildReq(),
        res as any,
      ),
    ).rejects.toBeInstanceOf(InternalServerErrorException);

    // The raw Supabase error message is never written to the response.
    expect(res.json).not.toHaveBeenCalled();
    expect(exportService.exportGrades).not.toHaveBeenCalled();
  });

  it('always applies the tenant_id filter even when query params are not provided', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [
          // A row whose embedded subject belongs to another tenant never leaves.
          {
            subjects: { name: 'Foreign', tenant_id: 'tenant-2' },
            students: IN_LEAF,
          },
        ],
        error: null,
      });

    await controller.exportGrades('csv', exportQuery, buildReq(), buildRes());

    // tenant_id and the grant school are mandatory query predicates (FR-001);
    // student_id/term_id are skipped when absent.
    expect(chain.eq).toHaveBeenCalledTimes(2);
    expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    expect(chain.eq).toHaveBeenCalledWith(
      'students.organization_id',
      GRANT_ORG,
    );
    // A tenant-wide caller is still confined to the grant's one school.
    expect(chain.in).not.toHaveBeenCalled();
    // The soft-delete filter is always applied, independent of query params.
    expect(chain.is).toHaveBeenCalledWith('deleted_at', null);
    // Embedded rows of another tenant are dropped before export.
    expect(exportService.exportGrades).toHaveBeenCalledWith(
      [],
      'csv',
      undefined,
      GRANT_COLUMNS,
    );
  });

  it('handles missing grade fields with N/A defaults', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [{ subjects: undefined, students: IN_LEAF }],
        error: null,
      });

    await controller.exportGrades('pdf', exportQuery, buildReq(), buildRes());

    const flat = exportService.exportGrades.mock.calls[0][0][0];
    expect(flat.subject_name).toBe('N/A');
    expect(flat.score).toBe(0);
    expect(flat.grade).toBe('N/A');
    // teacher_name column dropped (grades row has no such field → was always N/A)
    expect(flat.teacher_name).toBeUndefined();
    expect(flat.comments).toBe('');
  });

  it('coerces non-string subject names via asString helper', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [
          { subjects: { name: 42 }, marks_obtained: 70, students: IN_LEAF },
        ],
        error: null,
      });

    await controller.exportGrades('csv', exportQuery, buildReq(), buildRes());
    const flat = exportService.exportGrades.mock.calls[0][0][0];
    expect(flat.subject_name).toBe('42');
  });

  it('returns N/A for object subject names that are not strings/numbers/booleans', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [{ subjects: { name: { nested: 'object' } }, students: IN_LEAF }],
        error: null,
      });

    await controller.exportGrades('csv', exportQuery, buildReq(), buildRes());
    const flat = exportService.exportGrades.mock.calls[0][0][0];
    expect(flat.subject_name).toBe('N/A');
  });
});

/**
 * FR-001 (BP-BLUEPRINT-0395-001): the school/leaf predicate is applied INSIDE the query,
 * before paging and before the count. The fake below evaluates the recorded PostgREST
 * filters over an in-memory mixed-school cohort (inner-embed semantics: a failed embedded
 * filter drops the parent row), so the controller cannot pass by filtering after fetch.
 */
describe('FR-001 grade export leaf scope', () => {
  const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  type Row = Record<string, any>;
  const grade = (id: string, school: string, subject: string): Row => ({
    id,
    tenant_id: 'tenant-1',
    deleted_at: null,
    marks_obtained: 50,
    letter_grade: 'C',
    remarks: '',
    assessments: { name: 'CAT', tenant_id: 'tenant-1' },
    subjects: { name: subject, tenant_id: 'tenant-1' },
    students: { organization_id: school, tenant_id: 'tenant-1' },
  });
  const cohort: Row[] = [
    grade('g1', SCHOOL_A, 'Math-A'),
    grade('g2', SCHOOL_B, 'Math-B'),
    grade('g3', SCHOOL_A, 'English-A'),
    grade('g4', SCHOOL_B, 'English-B'),
  ];

  const read = (row: Row, path: string) =>
    path.split('.').reduce((v: any, k) => (v == null ? v : v[k]), row);

  function fakeClient(rows: Row[]) {
    const calls: string[] = [];
    const filters: Array<(r: Row) => boolean> = [];
    let window: [number, number] = [0, Number.MAX_SAFE_INTEGER];
    const builder: any = {
      select: jest.fn(() => (calls.push('select'), builder)),
      eq: jest.fn((col: string, v: unknown) => {
        calls.push(`eq:${col}`);
        filters.push((r) => read(r, col) === v);
        return builder;
      }),
      is: jest.fn((col: string, v: unknown) => {
        calls.push(`is:${col}`);
        filters.push((r) => (read(r, col) ?? null) === v);
        return builder;
      }),
      in: jest.fn((col: string, vs: unknown[]) => {
        calls.push(`in:${col}`);
        filters.push((r) => vs.includes(read(r, col)));
        return builder;
      }),
      order: jest.fn(() => (calls.push('order'), builder)),
      range: jest.fn((from: number, to: number) => {
        calls.push('range');
        window = [from, to];
        return builder;
      }),
      then: (resolve: (v: unknown) => unknown) => {
        const matched = rows.filter((r) => filters.every((f) => f(r)));
        return resolve({
          data: matched.slice(window[0], window[1] + 1),
          error: null,
        });
      },
    };
    return { client: { from: jest.fn(() => builder) }, builder, calls };
  }

  async function run(organizationId: string, scope: unknown) {
    const fake = fakeClient(cohort);
    const exportService = {
      exportGrades: jest.fn().mockResolvedValue({
        data: Buffer.from('x'),
        mimeType: 'text/csv',
        extension: 'csv',
      }),
    };
    const controller = new ExportGradesController(
      exportService as unknown as DataExportService,
      { getClient: () => fake.client } as unknown as SupabaseService,
    );
    const res = { setHeader: jest.fn(), send: jest.fn() };
    await controller.exportGrades(
      'csv',
      exportQuery,
      {
        user: { tenant_id: 'tenant-1' },
        organizationScope: scope,
        exportLifecycle: gradesGrant(organizationId),
      } as unknown as AuthenticatedRequest,
      res as any,
    );
    return { fake, rows: exportService.exportGrades.mock.calls[0][0] };
  }

  it('FR-001: a mixed-school cohort returns no out-of-leaf row and the count excludes them', async () => {
    const { rows } = await run(SCHOOL_A, {
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    });
    expect(rows.map((r: Row) => r.subject_name)).toEqual([
      'Math-A',
      'English-A',
    ]);
    // The exported row count is the in-leaf count only.
    expect(rows).toHaveLength(2);
  });

  it('FR-001: the leaf predicate is inside the query, before the page window', async () => {
    const { fake } = await run(SCHOOL_A, {
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    });
    expect(fake.builder.eq).toHaveBeenCalledWith(
      'students.organization_id',
      SCHOOL_A,
    );
    expect(fake.calls.indexOf('eq:students.organization_id')).toBeLessThan(
      fake.calls.indexOf('range'),
    );
  });

  it('FR-006: a tenant-wide scope sees only the one school of its export grant', async () => {
    const { rows } = await run(SCHOOL_B, {
      tenantWide: true,
      organizationIds: [],
    });
    expect(rows.map((r: Row) => r.subject_name)).toEqual([
      'Math-B',
      'English-B',
    ]);
  });

  it('FR-001 / FR-004: a caller without the lifecycle grant is refused before any query', async () => {
    const fake = fakeClient(cohort);
    const controller = new ExportGradesController(
      { exportGrades: jest.fn() } as unknown as DataExportService,
      { getClient: () => fake.client } as unknown as SupabaseService,
    );
    for (const scope of [
      undefined,
      { tenantWide: false, organizationIds: [] },
    ]) {
      await expect(
        controller.exportGrades(
          'csv',
          exportQuery,
          {
            user: { tenant_id: 'tenant-1' },
            organizationScope: scope,
          } as unknown as AuthenticatedRequest,
          { setHeader: jest.fn(), send: jest.fn() } as any,
        ),
      ).rejects.toMatchObject({ code: 'EXPORT.CAPABILITY.REQUIRED' });
    }
    expect(fake.client.from).not.toHaveBeenCalled();
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.6 (BP-BLUEPRINT-0584-001). A grade export never
 * leaves as an official transcript: the transcript document is issued only by the
 * route POST grades/transcript-documents/minimized (TranscriptIssuerController), which
 * carries only the fields the issuer's approved schema allows. This drives that route
 * end-to-end over the real issuer schema, readiness and document services.
 */
describe('ExportGradesController', () => {
  const TENANT = 'tenant-A';
  const ISSUER = 'uni-issuer-1';
  const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';

  function transcriptRoute(allowedFields: string[] | null) {
    const sourceRecord = {
      student: {
        first_name: 'Ada',
        last_name: 'Obi',
        admission_number: 'ADM-1',
        national_id: 'NID-99',
        guardian_phone: '+254700000000',
      },
      generatedAt: new Date('2026-11-10T09:00:00.000Z'),
      history: [
        { termName: 'Term 1', subjects: [{ name: 'Maths', grade: 'A' }] },
      ],
    };
    const found = (value: unknown) => jest.fn().mockResolvedValue(value);
    const prisma = {
      transcript_issuer_schemas: {
        findFirst: found(
          allowedFields
            ? {
                issuer_id: ISSUER,
                schema_version: 3,
                allowed_fields: allowedFields,
              }
            : null,
        ),
      },
      grading_scale_versions: { findFirst: found({ version_no: 1 }) },
      gpa_rule_versions: { findFirst: found({ version_no: 1 }) },
      transcript_disclosure_policies: {
        findFirst: found({ issuer_id: ISSUER, schema_version: 3 }),
      },
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const grades = {
      generateTranscript: jest.fn().mockResolvedValue(sourceRecord),
    };
    const schemas = new TranscriptIssuerSchemaService(
      prisma as never,
      audit as never,
    );
    const controller = new TranscriptIssuerController(
      schemas,
      new TranscriptDocumentService(
        grades as never,
        schemas,
        audit as never,
        new TranscriptReadinessService(prisma as never),
      ),
    );
    const req = {
      user: { sub: 'exam-officer-1', tenant_id: TENANT },
      authorizedRoles: ['exam_officer'],
    } as never;
    return { controller, req, sourceRecord, grades };
  }

  it('BP-BLUEPRINT-0584-AC-001 minimizes the transcript to the approved issuer schema fields', async () => {
    const env = transcriptRoute(['learner_name', 'courses']);
    const before = JSON.stringify(env.sourceRecord);
    const issued = await env.controller.issueMinimized(
      {
        student_id: STUDENT,
        issuer_id: ISSUER,
        requested_fields: [
          'learner_name',
          'courses',
          'student_number',
          'national_id',
          'guardian_phone',
        ],
      },
      env.req,
    );
    expect(issued).toMatchObject({ issuer_id: ISSUER, schema_version: 3 });
    expect(Object.keys(issued.document).sort()).toEqual([
      'courses',
      'learner_name',
    ]);
    expect(issued.omitted_fields).toEqual([
      'guardian_phone',
      'national_id',
      'student_number',
    ]);
    const body = JSON.stringify(issued.document);
    expect(body).not.toContain('NID-99');
    expect(body).not.toContain('+254700000000');
    expect(JSON.stringify(env.sourceRecord)).toBe(before);
    // The grade read is the caller's own, with their authorized roles.
    expect(env.grades.generateTranscript).toHaveBeenCalledWith(
      STUDENT,
      TENANT,
      {
        userId: 'exam-officer-1',
        roles: ['exam_officer'],
      },
    );

    const unapproved = transcriptRoute(null);
    await expect(
      unapproved.controller.issueMinimized(
        {
          student_id: STUDENT,
          issuer_id: ISSUER,
          requested_fields: ['learner_name'],
        },
        unapproved.req,
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'TRANSCRIPT.AUTHORITY.NOT_CONFIGURED',
        missing: ['issuer_schema'],
      },
    });
    expect(unapproved.grades.generateTranscript).not.toHaveBeenCalled();
  });
});
