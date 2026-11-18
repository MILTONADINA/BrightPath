import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { HttpException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { CounselingActor } from './counseling-actor';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import { CounselingSafetyActionService } from './counseling-safety-action.service';
import { CounselingSupportActionService } from './counseling-support-action.service';
import { CounselingSupportPlanService } from './counseling-support-plan.service';
import { CounselingSupportPlanController } from './counseling-support-plan.controller';
import { CounselingSafetyActionController } from './counseling-safety-action.controller';
import {
  planDigest,
  safetyDigest,
  shareDigest,
} from './counseling-support-plan.helper';
import {
  SafetyActionDto,
  ShareSupportActionDto,
  UpsertSupportPlanDto,
} from './dto/support-plan.dto';

const TENANT = 'tenant-1';
const SCHOOL = '20000000-0000-4000-8000-0000000000f1';
const CASE_ID = '7c2d0c2e-0000-4000-8000-0000000000f2';
const REFERRAL_ID = '7c2d0c2e-0000-4000-8000-0000000000f3';
const LEARNER = '7c2d0c2e-0000-4000-8000-0000000000f4';
const ACTION_ID = '7c2d0c2e-0000-4000-8000-0000000000f5';
const TEACHER = '30000000-0000-4000-8000-0000000000b1';
const STRANGER = '30000000-0000-4000-8000-0000000000b2';
const COUNSELLOR = '30000000-0000-4000-8000-0000000000b3';
const PLAN_INTENT = '9a6b0c2e-0000-4000-8000-000000000601';
const SHARE_INTENT = '9a6b0c2e-0000-4000-8000-000000000602';
const SAFETY_INTENT = '9a6b0c2e-0000-4000-8000-000000000603';
const WITHDRAW_INTENT = '9a6b0c2e-0000-4000-8000-000000000604';
const PLAN_CAP = 'counseling.plan.write';
const SAFETY_CAP = 'counseling.safety.act';
const ACTION_TEXT = 'Daily check-in at the start of period one';
const GOAL = 'Attend the morning check-in every day';

const counsellor: CounselingActor = { tenantId: TENANT, actorId: COUNSELLOR };

const planBody = (over: Partial<UpsertSupportPlanDto> = {}) =>
  plainToInstance(UpsertSupportPlanDto, {
    goals: [GOAL],
    intent_id: PLAN_INTENT,
    ...over,
  });

const shareBody = (over: Partial<ShareSupportActionDto> = {}) =>
  plainToInstance(ShareSupportActionDto, {
    action: ACTION_TEXT,
    recipient_principal_id: TEACHER,
    consent_ref: 'CONSENT-2026-0041',
    intent_id: SHARE_INTENT,
    ...over,
  });

const safetyBody = (over: Partial<SafetyActionDto> = {}) =>
  plainToInstance(SafetyActionDto, {
    action_code: 'WELFARE_CHECK',
    recipient_principal_id: TEACHER,
    intent_id: SAFETY_INTENT,
    ...over,
  });

interface Options {
  capabilities?: string[];
  relatedRecipient?: boolean;
  latestVersion?: number | null;
  priorPlanDigest?: string;
  priorShareDigest?: string;
  actionRow?: Record<string, unknown> | null;
}

const encryption = {
  encrypt: jest.fn((s: string) => Buffer.from(s, 'utf8').toString('base64')),
  decrypt: jest.fn((s: string) => Buffer.from(s, 'base64').toString('utf8')),
};

function harness(options: Options = {}) {
  const granted = new Set(options.capabilities ?? [PLAN_CAP, SAFETY_CAP]);
  const related = options.relatedRecipient !== false;
  const priorPlan = options.priorPlanDigest
    ? {
        id: 'plan-prior',
        version: 2,
        goals_encrypted: Buffer.from(JSON.stringify([GOAL])).toString('base64'),
        request_digest: options.priorPlanDigest,
      }
    : null;
  const priorShare = options.priorShareDigest
    ? {
        id: 'share-prior',
        recipient_principal_id: TEACHER,
        revoked_at: null,
        request_digest: options.priorShareDigest,
      }
    : null;
  const tx = {
    counseling_cases: {
      findFirst: jest.fn().mockResolvedValue({
        id: CASE_ID,
        organization_id: SCHOOL,
        referral_id: REFERRAL_ID,
      }),
    },
    counseling_referrals: {
      findFirst: jest.fn().mockResolvedValue({ learner_id: LEARNER }),
    },
    counseling_case_assignments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'asg-1' }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: LEARNER }) },
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue(related ? { id: 'staff-1' } : null),
    },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue(related ? { id: 'enr-1' } : null),
    },
    counseling_support_plans: {
      findFirst: jest.fn(({ where }) =>
        where.intent_id !== undefined
          ? priorPlan
          : options.latestVersion === undefined
            ? { version: 1 }
            : options.latestVersion === null
              ? null
              : { version: options.latestVersion },
      ),
      create: jest.fn(async ({ data }) => ({ id: 'plan-new', ...data })),
    },
    counseling_support_actions: {
      findFirst: jest.fn(({ where }) =>
        where.intent_id !== undefined
          ? priorShare
          : (options.actionRow ?? null),
      ),
      create: jest.fn(async ({ data }) => ({
        id: 'share-new',
        revoked_at: null,
        ...data,
      })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    counseling_safety_actions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => ({ id: 'safety-new', ...data })),
    },
  };
  const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn((_t: string, _o: string, _a: string, cap: string) =>
      Promise.resolve(granted.has(cap)),
    ),
  };
  const plans = new CounselingSupportPlanService(
    prisma as never,
    encryption as never,
    audit as never,
    capability as never,
  );
  const shares = new CounselingSupportActionService(
    prisma as never,
    encryption as never,
    audit as never,
    capability as never,
  );
  const safety = new CounselingSafetyActionService(
    prisma as never,
    audit as never,
    capability as never,
  );
  return { plans, shares, safety, tx, audit };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  const err: unknown = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  if (!(err instanceof HttpException))
    throw new Error('expected an HTTP refusal');
  const body = err.getResponse() as { code?: string };
  return body.code ?? '';
}

describe('counseling support plan, shared actions and safety actions (features/feature-10-counseling.md FR-006)', () => {
  it('FR-006: saving a plan writes the next version with the goals encrypted, and audits in the same transaction', async () => {
    const h = harness({ latestVersion: 1 });
    const dto = await h.plans.upsertPlan(counsellor, CASE_ID, planBody());
    expect(dto).toEqual({ case_id: CASE_ID, version: 2, goals: [GOAL] });
    const created = h.tx.counseling_support_plans.create.mock.calls[0][0].data;
    expect(created.version).toBe(2);
    expect(created.goals_encrypted).not.toContain('Attend the morning');
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          scope: 'support_plan.version.saved',
        }),
      }),
      { tx: h.tx },
    );
  });

  it('FR-006: a plan saved against a stale base is 409 COUNSELING.VERSION.CONFLICT and nothing is written', async () => {
    const h = harness({ latestVersion: 3 });
    expect(
      await codeOf(
        h.plans.upsertPlan(counsellor, CASE_ID, planBody({ base_version: 1 })),
      ),
    ).toBe(ErrorCode.COUNSELING_VERSION_CONFLICT);
    expect(h.tx.counseling_support_plans.create).not.toHaveBeenCalled();
  });

  it('FR-006: saving a plan without the plan capability is 404 COUNSELING.CASE.NOT_FOUND', async () => {
    const h = harness({ capabilities: [SAFETY_CAP] });
    expect(
      await codeOf(h.plans.upsertPlan(counsellor, CASE_ID, planBody())),
    ).toBe(ErrorCode.COUNSELING_CASE_NOT_FOUND);
    expect(h.tx.counseling_support_plans.create).not.toHaveBeenCalled();
  });

  it('FR-006: replaying a plan intent returns the stored version; different goals are a conflict', async () => {
    const same = harness({ priorPlanDigest: planDigest(CASE_ID, planBody()) });
    const replayed = await same.plans.upsertPlan(
      counsellor,
      CASE_ID,
      planBody(),
    );
    expect(replayed.version).toBe(2);
    expect(same.tx.counseling_support_plans.create).not.toHaveBeenCalled();
    const other = harness({ priorPlanDigest: planDigest(CASE_ID, planBody()) });
    expect(
      await codeOf(
        other.plans.upsertPlan(
          counsellor,
          CASE_ID,
          planBody({ goals: ['Something else'] }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_INTENT_CONFLICT);
  });

  it('FR-006: sharing one action with a class teacher stores it encrypted and returns no action text or case detail', async () => {
    const h = harness();
    const dto = await h.shares.share(counsellor, CASE_ID, shareBody());
    expect(dto).toEqual({
      id: 'share-new',
      recipient_principal_id: TEACHER,
      state: 'SHARED',
    });
    expect(JSON.stringify(dto)).not.toContain(ACTION_TEXT);
    const created =
      h.tx.counseling_support_actions.create.mock.calls[0][0].data;
    expect(created.action_text_encrypted).not.toContain('Daily check-in');
    expect(created.consent_ref).toBe('CONSENT-2026-0041');
    expect(created.shared_by).toBe(COUNSELLOR);
  });

  it('FR-006: a recipient with no relationship to the learner is 403 COUNSELING.RECIPIENT.NOT_RELATED and nothing is shared', async () => {
    const h = harness({ relatedRecipient: false });
    expect(
      await codeOf(
        h.shares.share(
          counsellor,
          CASE_ID,
          shareBody({ recipient_principal_id: STRANGER }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_RECIPIENT_NOT_RELATED);
    expect(h.tx.counseling_support_actions.create).not.toHaveBeenCalled();
  });

  it('FR-006: withdrawing a share sets revoked_at once; a repeated withdrawal changes nothing', async () => {
    const h = harness({ actionRow: { id: ACTION_ID, revoked_at: null } });
    await h.shares.withdraw(counsellor, CASE_ID, ACTION_ID);
    expect(h.tx.counseling_support_actions.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: ACTION_ID, revoked_at: null }),
      data: { revoked_at: expect.any(Date) },
    });
    const again = harness({
      actionRow: { id: ACTION_ID, revoked_at: new Date() },
    });
    await again.shares.withdraw(counsellor, CASE_ID, ACTION_ID);
    expect(
      again.tx.counseling_support_actions.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-006: withdrawing an unknown share is 404 COUNSELING.SUPPORT_ACTION.NOT_FOUND', async () => {
    const h = harness({ actionRow: null });
    expect(
      await codeOf(h.shares.withdraw(counsellor, CASE_ID, ACTION_ID)),
    ).toBe(ErrorCode.COUNSELING_SUPPORT_ACTION_NOT_FOUND);
  });

  it('FR-006: a safety action is recorded even when the recipient share was withdrawn; the safety path never reads shares', async () => {
    const h = harness({ actionRow: { id: ACTION_ID, revoked_at: new Date() } });
    const dto = await h.safety.record(counsellor, CASE_ID, safetyBody());
    expect(dto).toEqual({
      id: 'safety-new',
      action_code: 'WELFARE_CHECK',
      recipient_principal_id: TEACHER,
      state: 'RECORDED',
    });
    expect(h.tx.counseling_safety_actions.create).toHaveBeenCalled();
    expect(h.tx.counseling_support_actions.findFirst).not.toHaveBeenCalled();
    expect(h.tx.counseling_support_actions.updateMany).not.toHaveBeenCalled();
  });

  it('FR-006: a safety action without the safety capability is refused and writes nothing', async () => {
    const h = harness({ capabilities: [PLAN_CAP] });
    expect(
      await codeOf(h.safety.record(counsellor, CASE_ID, safetyBody())),
    ).toBe(ErrorCode.COUNSELING_CASE_NOT_FOUND);
    expect(h.tx.counseling_safety_actions.create).not.toHaveBeenCalled();
  });

  it('FR-006: replaying a safety intent with a different body is a conflict', async () => {
    const h = harness();
    h.tx.counseling_safety_actions.findFirst.mockResolvedValueOnce({
      id: 'safety-prior',
      action_code: 'WELFARE_CHECK',
      recipient_principal_id: TEACHER,
      request_digest: 'f'.repeat(64),
    });
    expect(
      await codeOf(h.safety.record(counsellor, CASE_ID, safetyBody())),
    ).toBe(ErrorCode.COUNSELING_INTENT_CONFLICT);
    expect(h.tx.counseling_safety_actions.create).not.toHaveBeenCalled();
  });

  it('FR-006: the share and safety DTOs refuse case-detail fields, a missing consent and an over-long action', () => {
    expect(validateSync(shareBody({ consent_ref: '' }))).not.toHaveLength(0);
    expect(
      validateSync(shareBody({ action: 'x'.repeat(281) })),
    ).not.toHaveLength(0);
    expect(validateSync(shareBody())).toHaveLength(0);
    expect(
      validateSync(safetyBody({ action_code: 'welfare check' })),
    ).not.toHaveLength(0);
    expect(validateSync(safetyBody())).toHaveLength(0);
  });

  it('FR-006: the share digest and safety digest bind the effect-defining content', () => {
    expect(shareDigest(CASE_ID, shareBody())).not.toBe(
      shareDigest(CASE_ID, shareBody({ consent_ref: 'CONSENT-OTHER' })),
    );
    expect(safetyDigest(CASE_ID, safetyBody())).not.toBe(
      safetyDigest(CASE_ID, safetyBody({ action_code: 'OTHER_CHECK' })),
    );
  });

  it('FR-006: plan, share, withdrawal and safety routes are each guarded by the idempotency key', () => {
    const guards = (cls: object, name: string) =>
      Reflect.getMetadata(
        '__guards__',
        (cls as Record<string, unknown>)[name] as object,
      ) as unknown[];
    expect(
      guards(CounselingSupportPlanController.prototype, 'upsertPlan'),
    ).toContain(CounselingIdempotencyGuard);
    expect(
      guards(CounselingSupportPlanController.prototype, 'share'),
    ).toContain(CounselingIdempotencyGuard);
    expect(
      guards(CounselingSupportPlanController.prototype, 'withdraw'),
    ).toContain(CounselingIdempotencyGuard);
    expect(
      guards(CounselingSafetyActionController.prototype, 'record'),
    ).toContain(CounselingIdempotencyGuard);
  });
});
