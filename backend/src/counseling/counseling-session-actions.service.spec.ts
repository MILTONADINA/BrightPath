import { Test, TestingModule } from '@nestjs/testing';
import { asPrisma } from '../common/testing/in-memory-where';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { AuditService } from '../audit/audit.service';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingSafetyActionService } from './counseling-safety-action.service';
import { CounselingSessionActionsService } from './counseling-session-actions.service';
import { CounselingShareRecheckService } from './counseling-share-recheck.service';
import { CounselingSupportActionService } from './counseling-support-action.service';
import { SafetyActionDto, ShareSupportActionDto } from './dto/support-plan.dto';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';

const row = (over: Record<string, unknown> = {}) => ({
  id: 's-1',
  tenant_id: TENANT,
  student_id: 'stu-1',
  counselor_id: 'c-1',
  session_type: 'academic',
  session_date: new Date('2026-06-04T00:00:00.000Z'),
  session_time: null,
  duration_minutes: null,
  reason: 'Reason',
  notes: null,
  recommendations: null,
  follow_up_required: false,
  follow_up_date: null,
  status: 'scheduled',
  parent_notified: false,
  confidential: true,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

describe('CounselingSessionActionsService', () => {
  let service: CounselingSessionActionsService;
  let prisma: {
    counseling_sessions: {
      findFirst: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    students: { findMany: jest.Mock };
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      counseling_sessions: {
        findFirst: jest.fn().mockResolvedValue(row()),
        update: jest.fn().mockResolvedValue(row()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      // addNote appends atomically via $executeRaw; returns the affected count.
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CounselingSessionActionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CounselingSessionActionsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('complete sets status + optional summary/recommendations', async () => {
    await service.complete(TENANT, 's-1', {
      summary: 'S',
      recommendations: 'R',
    });
    const data = prisma.counseling_sessions.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('completed');
    expect(data.reason).toBe('S');
    expect(data.recommendations).toBe('R');
    expect(data.updated_at).toBeInstanceOf(Date);
  });

  it('complete omits reason/recommendations when not provided', async () => {
    await service.complete(TENANT, 's-1', {});
    const data = prisma.counseling_sessions.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('completed');
    expect('reason' in data).toBe(false);
    expect('recommendations' in data).toBe(false);
  });

  it('cancel sets status cancelled', async () => {
    await service.cancel(TENANT, 's-1');
    expect(
      prisma.counseling_sessions.updateMany.mock.calls[0][0].data.status,
    ).toBe('cancelled');
  });

  it('complete only fires from a non-terminal prior status (compare-and-set)', async () => {
    await service.complete(TENANT, 's-1', {});
    expect(prisma.counseling_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ['scheduled', 'in_progress'] },
        }),
      }),
    );
  });

  it('rejects completing an already-cancelled session (terminal-state guard)', async () => {
    prisma.counseling_sessions.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce(
      row({ status: 'cancelled' }),
    );
    const err = await service.complete(TENANT, 's-1', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect(err.message).toMatch(/already cancelled/);
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });

  it('rejects cancelling an already-completed session (terminal-state guard)', async () => {
    prisma.counseling_sessions.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce(
      row({ status: 'completed' }),
    );
    await expect(service.cancel(TENANT, 's-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });

  it('same-intent retry returns the committed terminal result', async () => {
    prisma.counseling_sessions.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce(
      row({ status: 'completed', reason: 'already committed' }),
    );

    await expect(service.complete(TENANT, 's-1', {})).resolves.toMatchObject({
      id: 's-1',
      status: 'completed',
      summary: 'already committed',
    });
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });

  it('keeps the CAS and fallible result enrichment in one transaction with no second write', async () => {
    prisma.students.findMany.mockRejectedValueOnce(new Error('transient read'));

    await expect(service.cancel(TENANT, 's-1')).rejects.toThrow(
      'transient read',
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.counseling_sessions.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });

  it('scheduleFollowUp sets the follow-up flag + date', async () => {
    await service.scheduleFollowUp(TENANT, 's-1', '2026-07-01');
    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.follow_up_required).toBe(true);
    expect(data.follow_up_date.toISOString()).toBe('2026-07-01T00:00:00.000Z');
  });

  it('throws NotFound when the session is absent', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce(null);
    await expect(service.cancel(TENANT, 's-x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('addNote appends atomically via a single tenant-scoped UPDATE (no read-modify-write)', async () => {
    prisma.$executeRaw.mockResolvedValueOnce(1);
    const result = await service.addNote(TENANT, 's-1', {
      note_type: 'observation',
      content: 'Improved',
    });
    // Atomic append: one $executeRaw, NO read-then-write pair that could
    // lost-update a concurrent note. The session existence + tenant scope are
    // folded into the UPDATE's WHERE (affected-count), so no findFirst read.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
    const sql = prisma.$executeRaw.mock.calls[0][0] as { values: unknown[] };
    // The interpolated params carry the note entry (twice — seed + append arms),
    // the id, and the tenant — proving the WHERE is tenant-scoped.
    expect(sql.values).toEqual(expect.arrayContaining(['s-1', TENANT]));
    expect(
      sql.values.some(
        (v) => typeof v === 'string' && /observation: Improved/.test(v),
      ),
    ).toBe(true);
    expect(result).toMatchObject({
      session_id: 's-1',
      note_type: 'observation',
      content: 'Improved',
    });
    expect(typeof result.id).toBe('string');
    expect(result.id.length).toBeGreaterThan(0);
    expect(typeof result.created_at).toBe('string');
  });

  it('addNote throws NotFound when the tenant-scoped UPDATE affects 0 rows', async () => {
    prisma.$executeRaw.mockResolvedValueOnce(0);
    await expect(
      service.addNote(TENANT, 's-x', {
        note_type: 'intervention',
        content: 'x',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('counseling server primitives', () => {
  const TENANT_P = '10000000-0000-4000-8000-00000000d361';
  const SCHOOL_P = '20000000-0000-4000-8000-00000000d361';
  const CASE_K = '60000000-0000-4000-8000-00000000d361';
  const REFERRAL_K = '60000000-0000-4000-8000-00000000d3f6';
  const LEARNER_L = '50000000-0000-4000-8000-00000000d361';
  const TEACHER_T = '30000000-0000-4000-8000-00000000d3a6';
  const COUNSELLOR_C = '30000000-0000-4000-8000-00000000d3c6';
  const ACTION_TEXT = 'Seat near the door during tests';
  const CASE_DETAIL = 'Confidential case note: disclosed bereavement';
  const CONSENT = 'CONSENT-2026-0361';

  type Row = Record<string, unknown>;
  const counsellor: CounselingActor = {
    tenantId: TENANT_P,
    actorId: COUNSELLOR_C,
  };

  /** Case K with a teacher-visible action and recorded consent, in memory. */
  function planWorld() {
    const shares: Row[] = [];
    const safety: Row[] = [];
    const touched = new Set<string>();
    const relation = { teacherAssigned: true };
    const matches = (row: Row, where: Row) =>
      Object.entries(where).every(([key, value]) =>
        value && typeof value === 'object' && 'in' in value
          ? (value as { in: unknown[] }).in.includes(row[key])
          : row[key] === value,
      );
    const tables: Record<string, unknown> = {
      counseling_cases: {
        findFirst: jest.fn().mockResolvedValue({
          id: CASE_K,
          organization_id: SCHOOL_P,
          referral_id: REFERRAL_K,
        }),
        findMany: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
          Promise.resolve(
            where.id.in.includes(CASE_K)
              ? [{ id: CASE_K, referral_id: REFERRAL_K }]
              : [],
          ),
        ),
      },
      counseling_referrals: {
        findFirst: jest.fn().mockResolvedValue({ learner_id: LEARNER_L }),
        findMany: jest.fn(() =>
          Promise.resolve([{ id: REFERRAL_K, learner_id: LEARNER_L }]),
        ),
      },
      counseling_case_assignments: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            where.professional_principal_id === COUNSELLOR_C
              ? { id: 'assignment-c' }
              : null,
          ),
        ),
      },
      // Case detail lives beside the plan; sharing must never read it.
      counseling_case_note_versions: {
        findFirst: jest.fn().mockResolvedValue({ body_encrypted: CASE_DETAIL }),
        findMany: jest.fn(),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-t' }) },
      students: { findFirst: jest.fn() },
      student_enrollments: {
        findFirst: jest.fn(() =>
          Promise.resolve(
            relation.teacherAssigned ? { id: 'enrolment-l' } : null,
          ),
        ),
      },
      counseling_support_actions: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(shares.find((row) => matches(row, where)) ?? null),
        ),
        findMany: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(shares.filter((row) => matches(row, where))),
        ),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = {
            id: `share-${shares.length + 1}`,
            revoked_at: null,
            created_at: new Date('2026-11-12T09:00:00.000Z'),
            ...data,
          };
          shares.push(row);
          return Promise.resolve(row);
        }),
        updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
          const hit = shares.filter((row) => matches(row, where));
          hit.forEach((row) => Object.assign(row, data));
          return Promise.resolve({ count: hit.length });
        }),
      },
      counseling_safety_actions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = {
            id: `safety-${safety.length + 1}`,
            created_at: new Date('2026-11-12T11:00:00.000Z'),
            ...data,
          };
          safety.push(row);
          return Promise.resolve(row);
        }),
      },
    };
    const db: Record<string, unknown> = new Proxy(tables, {
      get(target, prop) {
        if (prop === '$transaction') {
          return (cb: (tx: unknown) => unknown) => cb(db);
        }
        if (typeof prop === 'string' && prop !== 'then') touched.add(prop);
        return target[prop as string];
      },
    });
    const audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    const capability: CounselingCapabilityService = {
      has: jest.fn(
        (_tenant: string, _school: string, actor: string, id: string) =>
          Promise.resolve(
            actor === COUNSELLOR_C &&
              ['counseling.plan.write', 'counseling.safety.act'].includes(id),
          ),
      ),
    } as never;
    const encryption = {
      encrypt: jest.fn((text: string) => `enc(${text})`),
      decrypt: jest.fn((text: string) => text.slice(4, -1)),
    };
    const auditService: AuditService = audit as never;
    return {
      shares,
      safety,
      touched,
      relation,
      tables: tables as Record<string, Record<string, jest.Mock>>,
      share: new CounselingSupportActionService(
        db as never,
        encryption as never,
        auditService,
        capability,
      ),
      safetyService: new CounselingSafetyActionService(
        db as never,
        auditService,
        capability,
      ),
      recheck: new CounselingShareRecheckService(asPrisma(db), auditService),
      /** What teacher T is shown: the live shares addressed to T. */
      liveForTeacher: () =>
        shares.filter(
          (row) => row.recipient_principal_id === TEACHER_T && !row.revoked_at,
        ),
    };
  }

  const shareBody = () =>
    plainToInstance(ShareSupportActionDto, {
      action: ACTION_TEXT,
      recipient_principal_id: TEACHER_T,
      consent_ref: CONSENT,
      intent_id: '90000000-0000-4000-8000-00000000d361',
    });
  const safetyBody = (n: number) =>
    plainToInstance(SafetyActionDto, {
      action_code: 'WELFARE_CHECK',
      recipient_principal_id: TEACHER_T,
      intent_id: `90000000-0000-4000-8000-00000000d36${n}`,
    });

  it('BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case', async () => {
    // Run 1: counsellor C shares one action with teacher T, then consent is revoked.
    const w = planWorld();
    const shared = await w.share.share(counsellor, CASE_K, shareBody());
    expect(shared).toEqual({
      id: 'share-1',
      recipient_principal_id: TEACHER_T,
      state: 'SHARED',
    });
    const projection = JSON.stringify(shared);
    for (const leak of [ACTION_TEXT, CASE_DETAIL, CASE_K, LEARNER_L, CONSENT]) {
      expect(projection).not.toContain(leak);
    }
    expect(w.touched.has('counseling_case_note_versions')).toBe(false);
    expect(w.shares[0]).toMatchObject({
      action_text_encrypted: `enc(${ACTION_TEXT})`,
      consent_ref: CONSENT,
    });
    expect(JSON.stringify(w.shares[0])).not.toContain(CASE_DETAIL);
    expect(w.liveForTeacher()).toHaveLength(1);

    await w.share.withdraw(counsellor, CASE_K, shared.id);
    expect(w.liveForTeacher()).toHaveLength(0);
    const afterConsent = await w.safetyService.record(
      counsellor,
      CASE_K,
      safetyBody(2),
    );
    expect(afterConsent.state).toBe('RECORDED');
    expect(w.safety).toHaveLength(1);

    // Run 2: T's assignment to learner L ends; the re-check removes T's view.
    const r = planWorld();
    await r.share.share(counsellor, CASE_K, shareBody());
    expect(r.liveForTeacher()).toHaveLength(1);
    r.relation.teacherAssigned = false;
    r.touched.clear();
    const result = await r.recheck.recheckShares({
      tenantId: TENANT_P,
      organizationId: SCHOOL_P,
      caseId: CASE_K,
    });
    expect(result).toEqual({ examined: 1, withdrawn: 1, remaining: false });
    expect(r.liveForTeacher()).toHaveLength(0);
    // The re-check never touches the safety partition, so it cannot suppress it.
    expect(r.touched.has('counseling_safety_actions')).toBe(false);
    const afterAssignment = await r.safetyService.record(
      counsellor,
      CASE_K,
      safetyBody(3),
    );
    expect(afterAssignment.state).toBe('RECORDED');
    expect(r.safety).toHaveLength(1);
    expect(r.safety[0]).toMatchObject({
      recipient_principal_id: TEACHER_T,
      action_code: 'WELFARE_CHECK',
    });
  });
});
