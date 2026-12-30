import { Test, TestingModule } from '@nestjs/testing';
import { ArgumentMetadata, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CounselingActionsController } from './counseling-actions.controller';
import { CounselingSessionActionsService } from './counseling-session-actions.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingCapabilityGuard } from './counseling-capability.guard';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import { CounselingSafetyActionController } from './counseling-safety-action.controller';
import { CounselingSafetyActionService } from './counseling-safety-action.service';
import { CounselingShareRecheckService } from './counseling-share-recheck.service';
import { CounselingSupportActionService } from './counseling-support-action.service';
import { CounselingSupportPlanController } from './counseling-support-plan.controller';
import { CounselingSupportPlanService } from './counseling-support-plan.service';
import {
  SafetyActionDto,
  ShareSupportActionDto,
  UpsertSupportPlanDto,
} from './dto/support-plan.dto';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('CounselingActionsController', () => {
  let controller: CounselingActionsController;
  let service: jest.Mocked<CounselingSessionActionsService>;
  let audit: { log: jest.Mock };
  let access: {
    ownCounselor: jest.Mock;
    requireOwnSession: jest.Mock;
    requireWelfareInScope: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      complete: jest.fn().mockResolvedValue({ id: 's-1' }),
      cancel: jest.fn().mockResolvedValue({ id: 's-1' }),
      scheduleFollowUp: jest.fn().mockResolvedValue({ id: 's-1' }),
      addNote: jest.fn().mockResolvedValue({ id: 'note-1' }),
    } as unknown as jest.Mocked<CounselingSessionActionsService>;
    access = {
      ownCounselor: jest.fn().mockResolvedValue('staff-1'),
      requireOwnSession: jest.fn().mockResolvedValue(undefined),
      requireWelfareInScope: jest.fn().mockResolvedValue(undefined),
    };
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CounselingActionsController],
      providers: [
        { provide: CounselingSessionActionsService, useValue: service },
        { provide: AuditService, useValue: audit },
        { provide: CounselingLegacyAccessService, useValue: access },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CounselingCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CounselingActionsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('complete delegates + audits', async () => {
    await controller.complete('s-1', { summary: 'S' }, req());
    expect(access.requireOwnSession).toHaveBeenCalledWith(
      't-1',
      undefined,
      'u-1',
      's-1',
    );
    expect(service.complete).toHaveBeenCalledWith('t-1', 's-1', {
      summary: 'S',
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 's-1',
        changes: {
          scope: 'complete',
          category: 'session',
          purpose: 'counseling.session.write',
        },
      }),
    );
  });

  it('cancel delegates + audits', async () => {
    await controller.cancel('s-1', {}, req());
    expect(service.cancel).toHaveBeenCalledWith('t-1', 's-1');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: {
          scope: 'cancel',
          category: 'session',
          purpose: 'counseling.session.write',
        },
      }),
    );
  });

  it('followUp passes the date through', async () => {
    await controller.followUp('s-1', { followUpDate: '2026-07-01' }, req());
    expect(service.scheduleFollowUp).toHaveBeenCalledWith(
      't-1',
      's-1',
      '2026-07-01',
    );
  });

  it('addNote delegates + audits a CREATE', async () => {
    const result = await controller.addNote(
      's-1',
      { note_type: 'observation', content: 'Improved' },
      req(),
    );
    expect(service.addNote).toHaveBeenCalledWith('t-1', 's-1', {
      note_type: 'observation',
      content: 'Improved',
    });
    expect(result).toEqual({ id: 'note-1' });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        resourceId: 's-1',
        changes: {
          scope: 'note',
          category: 'session',
          purpose: 'counseling.session.write',
        },
      }),
    );
  });

  it('throws Forbidden without tenant context', () => {
    expect(() => controller.complete('s-1', {}, req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() => controller.cancel('s-1', {}, req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.followUp('s-1', { followUpDate: 'x' }, req({ user: {} })),
    ).toThrow(ForbiddenException);
    expect(() =>
      controller.addNote(
        's-1',
        { note_type: 'observation', content: 'x' },
        req({ user: {} }),
      ),
    ).toThrow(ForbiddenException);
  });
});

describe('counseling joined journey', () => {
  const TENANT_J = '10000000-0000-4000-8000-00000000d461';
  const SCHOOL_J = '20000000-0000-4000-8000-00000000d461';
  const CASE_K = '60000000-0000-4000-8000-00000000d461';
  const REFERRAL_K = '60000000-0000-4000-8000-00000000d4f6';
  const LEARNER_L = '50000000-0000-4000-8000-00000000d461';
  const TEACHER_T = '30000000-0000-4000-8000-00000000d4a6';
  const COUNSELLOR_C = '30000000-0000-4000-8000-00000000d4c6';
  const ACTION_TEXT = 'Seat near the door during tests';
  const CASE_DETAIL = 'Confidential goal: process disclosed bereavement';
  const CONSENT = 'CONSENT-2026-0461';

  type Row = Record<string, unknown>;
  const asReq = (actorId: string) =>
    ({
      user: { tenant_id: TENANT_J, sub: actorId },
    }) as unknown as RoleScopedRequest;
  const pipe = new BrightPathValidationPipe();
  function viaPipe<T>(metatype: new () => T, value: Row): Promise<T> {
    const meta: ArgumentMetadata = { type: 'body', metatype };
    return pipe.transform(value, meta) as Promise<T>;
  }

  /** Case K behind the support-plan and safety-action routes. */
  function journey() {
    const plans: Row[] = [];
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
          organization_id: SCHOOL_J,
          referral_id: REFERRAL_K,
        }),
        findMany: jest.fn(() =>
          Promise.resolve([{ id: CASE_K, referral_id: REFERRAL_K }]),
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
      counseling_support_plans: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            where.intent_id !== undefined
              ? (plans.find((row) => row.intent_id === where.intent_id) ?? null)
              : (plans[plans.length - 1] ?? null),
          ),
        ),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = { id: `plan-${plans.length + 1}`, ...data };
          plans.push(row);
          return Promise.resolve(row);
        }),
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
    const capability = {
      has: jest.fn(
        (_tenant: string, _school: string, actor: string, id: string) =>
          Promise.resolve(
            actor === COUNSELLOR_C &&
              ['counseling.plan.write', 'counseling.safety.act'].includes(id),
          ),
      ),
    } as unknown as CounselingCapabilityService;
    const encryption = {
      encrypt: jest.fn((text: string) => `enc(${text})`),
      decrypt: jest.fn((text: string) => text.slice(4, -1)),
    };
    const auditService = audit as unknown as AuditService;
    return {
      plans,
      shares,
      safety,
      touched,
      relation,
      planRoute: new CounselingSupportPlanController(
        new CounselingSupportPlanService(
          db as never,
          encryption as never,
          auditService,
          capability,
        ),
        new CounselingSupportActionService(
          db as never,
          encryption as never,
          auditService,
          capability,
        ),
      ),
      safetyRoute: new CounselingSafetyActionController(
        new CounselingSafetyActionService(
          db as never,
          auditService,
          capability,
        ),
      ),
      /** The consent/assignment-change job (internal; no route). */
      recheck: new CounselingShareRecheckService(
        db as unknown as PrismaService,
        auditService,
      ),
      liveForTeacher: () =>
        shares.filter(
          (row) => row.recipient_principal_id === TEACHER_T && !row.revoked_at,
        ),
    };
  }

  /** Counsellor C's plan (with confidential detail) and one shared action. */
  async function planAndShare(j: ReturnType<typeof journey>) {
    const plan = await j.planRoute.upsertPlan(
      CASE_K,
      await viaPipe(UpsertSupportPlanDto, {
        goals: [CASE_DETAIL, ACTION_TEXT],
        intent_id: '90000000-0000-4000-8000-00000000d461',
      }),
      asReq(COUNSELLOR_C),
    );
    expect(plan.goals).toEqual([CASE_DETAIL, ACTION_TEXT]);
    return j.planRoute.share(
      CASE_K,
      await viaPipe(ShareSupportActionDto, {
        action: ACTION_TEXT,
        recipient_principal_id: TEACHER_T,
        consent_ref: CONSENT,
        intent_id: '90000000-0000-4000-8000-00000000d462',
      }),
      asReq(COUNSELLOR_C),
    );
  }

  async function safetyAction(j: ReturnType<typeof journey>, n: number) {
    return j.safetyRoute.record(
      CASE_K,
      await viaPipe(SafetyActionDto, {
        action_code: 'WELFARE_CHECK',
        recipient_principal_id: TEACHER_T,
        intent_id: `90000000-0000-4000-8000-00000000d46${n}`,
      }),
      asReq(COUNSELLOR_C),
    );
  }

  it('BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case', async () => {
    // Run 1: share one action with teacher T, then consent is revoked.
    const j = journey();
    const shared = await planAndShare(j);
    expect(shared).toEqual({
      id: 'share-1',
      recipient_principal_id: TEACHER_T,
      state: 'SHARED',
    });
    const projection = JSON.stringify(shared);
    for (const leak of [ACTION_TEXT, CASE_DETAIL, CASE_K, LEARNER_L, CONSENT]) {
      expect(projection).not.toContain(leak);
    }
    // The shared row carries only the one action, never the plan's goals.
    expect(JSON.stringify(j.shares[0])).not.toContain(CASE_DETAIL);
    expect(j.shares[0].action_text_encrypted).toBe(`enc(${ACTION_TEXT})`);
    expect(j.liveForTeacher()).toHaveLength(1);

    await j.planRoute.withdraw(CASE_K, shared.id, asReq(COUNSELLOR_C));
    expect(j.liveForTeacher()).toHaveLength(0);
    expect(j.shares[0].revoked_at).toBeInstanceOf(Date);
    const afterConsent = await safetyAction(j, 3);
    expect(afterConsent.state).toBe('RECORDED');
    expect(j.safety).toHaveLength(1);

    // Run 2: T's assignment to learner L ends; the job removes T's view.
    const r = journey();
    await planAndShare(r);
    expect(r.liveForTeacher()).toHaveLength(1);
    r.relation.teacherAssigned = false;
    r.touched.clear();
    const result = await r.recheck.recheckShares({
      tenantId: TENANT_J,
      organizationId: SCHOOL_J,
      caseId: CASE_K,
    });
    expect(result).toEqual({ examined: 1, withdrawn: 1, remaining: false });
    expect(r.liveForTeacher()).toHaveLength(0);
    expect(r.touched.has('counseling_safety_actions')).toBe(false);
    // The necessary authorized safety action still goes through its route.
    const afterAssignment = await safetyAction(r, 4);
    expect(afterAssignment.state).toBe('RECORDED');
    expect(r.safety).toHaveLength(1);
  });
});
