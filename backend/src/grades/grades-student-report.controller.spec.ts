import { Test, TestingModule } from '@nestjs/testing';
import { GradesStudentReportController } from './grades-student-report.controller';
import { GradesStudentReportService } from './grades-student-report.service';
import { GradesStudentStatsService } from './grades-student-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { randomUUID } from 'crypto';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { TranscriptDisclosureController } from './transcript-disclosure.controller';
import { TranscriptDisclosureService } from './transcript-disclosure.service';
import { TranscriptDeliveryController } from './transcript-delivery.controller';
import { TranscriptDeliveryService } from './transcript-delivery.service';
import { makeTable } from './transcript-issuer-key-fake.spec-helper';
import type { Row } from './transcript-issuer-key-fake.spec-helper';

describe('GradesStudentReportController', () => {
  let controller: GradesStudentReportController;
  const report = {
    gradeCard: jest.fn().mockResolvedValue({ subjects: [], overallAverage: 0 }),
    subjectPerformance: jest.fn().mockResolvedValue([]),
  };
  const stats = {
    studentStats: jest.fn().mockResolvedValue({ totalAssessments: 0 }),
  };
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesStudentReportController],
      providers: [
        { provide: GradesStudentReportService, useValue: report },
        { provide: GradesStudentStatsService, useValue: stats },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GradesStudentReportController);
  });

  afterEach(() => jest.clearAllMocks());

  it('gradeCard delegates with caller + studentId', async () => {
    await controller.studentGradeCard('stu-1', req);
    expect(report.gradeCard).toHaveBeenCalledWith('user-1', 'stu-1', false, {
      userId: 'user-1',
      roles: [],
    });
  });

  it('subjectPerformance delegates with caller + studentId', async () => {
    await controller.studentSubjectPerformance('stu-1', req);
    expect(report.subjectPerformance).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      false,
      { userId: 'user-1', roles: [] },
    );
  });

  it('studentStats delegates with caller + studentId + termId', async () => {
    await controller.studentStats('stu-1', { termId: 'term-1' }, req);
    expect(stats.studentStats).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      'term-1',
      false,
      { userId: 'user-1', roles: [] },
    );
  });

  it('studentStats passes undefined termId when omitted', async () => {
    await controller.studentStats('stu-1', {}, req);
    expect(stats.studentStats).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      undefined,
      false,
      { userId: 'user-1', roles: [] },
    );
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.9 (BP-BLUEPRINT-0587-001). A student report sent to
 * an outside recipient is a transcript disclosure, made only through the disclosure and
 * delivery routes: the exact purpose and recipient must be selected for the request and
 * hold a current grant; substituting either needs a new selection and grant; and the
 * delivery record claims delivery only, never acceptance or reliance by the recipient.
 */
describe('GradesStudentReportController', () => {
  const TENANT = 'tenant-A';
  const SCHOOL = 'school-1';
  const REGISTRAR = 'registrar-1';
  const REQUEST = '40000000-0000-4000-8000-000000000091';
  const STUDENT = '30000000-0000-4000-8000-000000000091';

  function routes() {
    let clock = Date.UTC(2026, 10, 1);
    const tick = (field: string) => (row: Row) => {
      clock += 1000;
      row[field] = new Date(clock);
    };
    const deliveries: Row[] = [];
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
      students: makeTable([
        { id: STUDENT, tenant_id: TENANT, organization_id: SCHOOL },
      ]),
      transcript_disclosure_grants: makeTable([], [], tick('recorded_at')),
      transcript_request_selections: makeTable([], [], tick('selected_at')),
      transcript_delivery_records: makeTable(deliveries),
    };
    db.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(db));
    const audit = { logAwait: jest.fn(async () => undefined) };
    return {
      deliveries,
      disclosure: new TranscriptDisclosureController(
        new TranscriptDisclosureService(db as never, audit as never),
      ),
      delivery: new TranscriptDeliveryController(
        new TranscriptDeliveryService(db as never, audit as never),
      ),
      req: {
        user: { sub: REGISTRAR, tenant_id: TENANT },
        authorizedRoles: ['registrar'],
      } as never,
    };
  }
  const grant = (
    recipient: string,
    status: 'granted' | 'withdrawn' = 'granted',
  ) =>
    ({
      intent_id: randomUUID(),
      purpose_code: 'scholarship',
      recipient_id: recipient,
      status,
    }) as never;
  const select = (recipient: string, purpose = 'scholarship') =>
    ({
      intent_id: randomUUID(),
      purpose_code: purpose,
      recipient_id: recipient,
      transcript_type: 'official',
    }) as never;
  const deliver = (
    recipient: string,
    purpose = 'scholarship',
    extra: Record<string, unknown> = {},
  ) =>
    ({
      intent_id: randomUUID(),
      purpose_code: purpose,
      recipient_id: recipient,
      delivered_at: '2026-11-10T09:00:00.000Z',
      ...extra,
    }) as never;

  it('BP-BLUEPRINT-0587-AC-001 reauthorizes purpose and recipient and claims delivery only', async () => {
    const env = routes();
    await env.disclosure.recordGrant(grant('uni-a'), env.req);
    await env.disclosure.selectForRequest(REQUEST, select('uni-a'), env.req);

    // Delivery of the selected, granted pair records delivery and nothing more, even
    // when the client asserts that the recipient accepted the transcript.
    const delivered = await env.delivery.recordDelivery(
      REQUEST,
      deliver('uni-a', 'scholarship', { outcome: { status: 'accepted' } }),
      env.req,
    );
    expect(delivered).toMatchObject({
      tenant_id: TENANT,
      request_id: REQUEST,
      purpose_code: 'scholarship',
      recipient_id: 'uni-a',
      claim: 'delivery_only',
      outcome_status: 'not_evidenced',
    });
    expect(JSON.stringify(delivered)).not.toContain('accepted');

    // A substituted recipient or purpose is not re-selected: refused, nothing written.
    for (const [recipient, purpose] of [
      ['uni-b', 'scholarship'],
      ['uni-a', 'transfer'],
    ]) {
      await expect(
        env.delivery.recordDelivery(
          REQUEST,
          deliver(recipient, purpose),
          env.req,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    }
    // Selecting the new recipient needs its own grant.
    await expect(
      env.disclosure.selectForRequest(REQUEST, select('uni-b'), env.req),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(env.deliveries).toHaveLength(1);

    // Re-authorized (grant + selection) the new recipient may be delivered to.
    await env.disclosure.recordGrant(grant('uni-b'), env.req);
    await env.disclosure.selectForRequest(REQUEST, select('uni-b'), env.req);
    await expect(
      env.delivery.recordDelivery(REQUEST, deliver('uni-b'), env.req),
    ).resolves.toMatchObject({ recipient_id: 'uni-b', claim: 'delivery_only' });

    // A withdrawn grant stops further delivery to that recipient.
    await env.disclosure.recordGrant(grant('uni-b', 'withdrawn'), env.req);
    await expect(
      env.delivery.recordDelivery(REQUEST, deliver('uni-b'), env.req),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(env.deliveries).toHaveLength(2);
    for (const row of env.deliveries) {
      expect(row).toMatchObject({
        claim: 'delivery_only',
        outcome_status: 'not_evidenced',
      });
    }
  });
});
