import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { HttpException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { CounselingActor } from './counseling-actor';
import { CounselingCaseOpenService } from './counseling-case-open.service';
import { CounselingCaseReassignService } from './counseling-case-reassign.service';
import { openCaseDigest, reassignDigest } from './counseling-case-open.helper';
import { CounselingCasesController } from './counseling-cases.controller';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import { OpenCaseDto, ReassignCaseDto } from './dto/case-open.dto';

const TENANT = 'tenant-1';
const SCHOOL = '20000000-0000-4000-8000-0000000000d1';
const REFERRAL_ID = '6b0d0c2e-0000-4000-8000-0000000000e1';
const CASE_ID = '6b0d0c2e-0000-4000-8000-0000000000e2';
const OPEN_INTENT = '9f5a0c2e-0000-4000-8000-000000000501';
const REASSIGN_INTENT = '9f5a0c2e-0000-4000-8000-000000000502';
const OTHER_INTENT = '9f5a0c2e-0000-4000-8000-000000000503';
const CURRENT = '30000000-0000-4000-8000-0000000000a1';
const NEXT = '30000000-0000-4000-8000-0000000000a2';
const COUNSELLOR = '30000000-0000-4000-8000-0000000000a3';
const OPEN_CAP = 'counseling.case.open';
const REASSIGN_CAP = 'counseling.case.reassign';

const opener: CounselingActor = { tenantId: TENANT, actorId: COUNSELLOR };

const openBody = (over: Partial<OpenCaseDto> = {}) =>
  plainToInstance(OpenCaseDto, {
    assignee_principal_id: CURRENT,
    intent_id: OPEN_INTENT,
    ...over,
  });

const reassignBody = (over: Partial<ReassignCaseDto> = {}) =>
  plainToInstance(ReassignCaseDto, {
    from_principal_id: CURRENT,
    to_principal_id: NEXT,
    reason_code: 'PROFESSIONAL_LEFT',
    intent_id: REASSIGN_INTENT,
    ...over,
  });

interface Options {
  capabilities?: string[];
  staffInSchool?: boolean;
  priorCaseDigest?: string;
  existingCase?: boolean;
  currentAssignee?: string | null;
  priorAssignmentDigest?: string;
  closedCount?: number;
}

function harness(options: Options = {}) {
  const granted = new Set(options.capabilities ?? [OPEN_CAP, REASSIGN_CAP]);
  const priorCase = options.priorCaseDigest
    ? {
        id: CASE_ID,
        referral_id: REFERRAL_ID,
        lifecycle_state: 'open',
        request_digest: options.priorCaseDigest,
      }
    : null;
  const caseRow = {
    id: CASE_ID,
    organization_id: SCHOOL,
    referral_id: REFERRAL_ID,
    lifecycle_state: 'open',
  };
  const priorAssignment = options.priorAssignmentDigest
    ? {
        id: 'asg-prior',
        case_id: CASE_ID,
        professional_principal_id: NEXT,
        effective_from: new Date('2026-11-10T15:00:00Z'),
        request_digest: options.priorAssignmentDigest,
      }
    : null;
  const currentAssignment =
    options.currentAssignee === null
      ? null
      : {
          id: 'asg-current',
          case_id: CASE_ID,
          professional_principal_id: options.currentAssignee ?? CURRENT,
          effective_to: null,
        };
  const tx = {
    counseling_referrals: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: REFERRAL_ID, organization_id: SCHOOL }),
    },
    counseling_cases: {
      findFirst: jest.fn(({ where }) =>
        where.intent_id !== undefined
          ? priorCase
          : where.referral_id !== undefined
            ? options.existingCase
              ? { id: CASE_ID }
              : null
            : caseRow,
      ),
      create: jest.fn(async ({ data }) => ({ id: CASE_ID, ...data })),
    },
    counseling_case_assignments: {
      findFirst: jest.fn(({ where }) =>
        where.intent_id !== undefined ? priorAssignment : currentAssignment,
      ),
      updateMany: jest
        .fn()
        .mockResolvedValue({ count: options.closedCount ?? 1 }),
      create: jest.fn(async ({ data }) => ({
        id: 'asg-new',
        effective_from: new Date('2026-11-10T16:00:00Z'),
        ...data,
      })),
    },
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          options.staffInSchool === false ? null : { id: 'staff-1' },
        ),
    },
    counseling_support_actions: {
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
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
  const open = new CounselingCaseOpenService(
    prisma as never,
    audit as never,
    capability as never,
  );
  const reassign = new CounselingCaseReassignService(
    prisma as never,
    audit as never,
    capability as never,
  );
  return { open, reassign, tx, audit };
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

describe('counseling case open and reassignment (features/feature-10-counseling.md FR-004, FR-007)', () => {
  it('FR-004: opening a referral creates one case and its first assignment, with the audit fact in the same transaction', async () => {
    const h = harness();
    const dto = await h.open.openCase(opener, REFERRAL_ID, openBody());
    expect(dto).toEqual({
      id: CASE_ID,
      referral_id: REFERRAL_ID,
      state: 'open',
    });
    expect(h.tx.counseling_cases.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        referral_id: REFERRAL_ID,
        organization_id: SCHOOL,
        intent_id: OPEN_INTENT,
      }),
    });
    expect(h.tx.counseling_case_assignments.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        case_id: CASE_ID,
        professional_principal_id: CURRENT,
        assigned_by: COUNSELLOR,
      }),
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ scope: 'case.opened' }),
      }),
      { tx: h.tx },
    );
  });

  it('FR-004: opening without the open capability is 404 COUNSELING.REFERRAL.NOT_FOUND, writes nothing, and is audited as a denial', async () => {
    const h = harness({ capabilities: [] });
    expect(await codeOf(h.open.openCase(opener, REFERRAL_ID, openBody()))).toBe(
      ErrorCode.COUNSELING_REFERRAL_NOT_FOUND,
    );
    expect(h.tx.counseling_cases.create).not.toHaveBeenCalled();
    expect(h.audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ scope: 'case_open_denied' }),
      }),
    );
  });

  it('FR-004: a second case for the same referral is 409 COUNSELING.VERSION.CONFLICT', async () => {
    const h = harness({ existingCase: true });
    expect(await codeOf(h.open.openCase(opener, REFERRAL_ID, openBody()))).toBe(
      ErrorCode.COUNSELING_VERSION_CONFLICT,
    );
    expect(h.tx.counseling_cases.create).not.toHaveBeenCalled();
  });

  it('FR-004: an assignee who is not staff of the school is 422 COUNSELING.ASSIGNEE.NOT_IN_SCHOOL and nothing is written', async () => {
    const h = harness({ staffInSchool: false });
    expect(await codeOf(h.open.openCase(opener, REFERRAL_ID, openBody()))).toBe(
      ErrorCode.COUNSELING_ASSIGNEE_NOT_IN_SCHOOL,
    );
    expect(h.tx.counseling_cases.create).not.toHaveBeenCalled();
  });

  it('FR-004: replaying the open intent with the same assignee returns the stored case; a different body is a conflict', async () => {
    const same = harness({
      priorCaseDigest: openCaseDigest(REFERRAL_ID, openBody()),
    });
    const replayed = await same.open.openCase(opener, REFERRAL_ID, openBody());
    expect(replayed.id).toBe(CASE_ID);
    expect(same.tx.counseling_cases.create).not.toHaveBeenCalled();

    const other = harness({
      priorCaseDigest: openCaseDigest(REFERRAL_ID, openBody()),
    });
    expect(
      await codeOf(
        other.open.openCase(
          opener,
          REFERRAL_ID,
          openBody({ assignee_principal_id: NEXT }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_INTENT_CONFLICT);
  });

  it('FR-007: reassigning closes the current interval and opens the new one in one transaction, with the intent and digest recorded', async () => {
    const h = harness();
    const dto = await h.reassign.reassign(opener, CASE_ID, reassignBody());
    expect(dto.professional_principal_id).toBe(NEXT);
    expect(h.tx.counseling_case_assignments.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: 'asg-current', effective_to: null }),
      data: { effective_to: expect.any(Date) },
    });
    expect(h.tx.counseling_case_assignments.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        professional_principal_id: NEXT,
        intent_id: REASSIGN_INTENT,
        request_digest: reassignDigest(CASE_ID, reassignBody()),
      }),
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          scope: 'case.reassigned',
          reason_code: 'PROFESSIONAL_LEFT',
        }),
      }),
      { tx: h.tx },
    );
  });

  it('FR-007: a stale base (the named from-principal is not the current assignee) is 409 and closes nothing', async () => {
    const h = harness({ currentAssignee: NEXT });
    expect(
      await codeOf(h.reassign.reassign(opener, CASE_ID, reassignBody())),
    ).toBe(ErrorCode.COUNSELING_VERSION_CONFLICT);
    expect(h.tx.counseling_case_assignments.updateMany).not.toHaveBeenCalled();
    expect(h.tx.counseling_case_assignments.create).not.toHaveBeenCalled();
  });

  it('FR-007: reassigning without the reassign capability is 404 COUNSELING.CASE.NOT_FOUND, even for a role holder', async () => {
    const h = harness({ capabilities: [OPEN_CAP] });
    expect(
      await codeOf(h.reassign.reassign(opener, CASE_ID, reassignBody())),
    ).toBe(ErrorCode.COUNSELING_CASE_NOT_FOUND);
    expect(h.tx.counseling_case_assignments.updateMany).not.toHaveBeenCalled();
  });

  it('FR-007: the reassign capability is the authority; the actor need not be the assignee', async () => {
    // The actor (COUNSELLOR) is not the current assignee (CURRENT); the write still succeeds.
    const granted = harness({ currentAssignee: CURRENT });
    const dto = await granted.reassign.reassign(
      opener,
      CASE_ID,
      reassignBody(),
    );
    expect(dto.professional_principal_id).toBe(NEXT);
  });

  it('FR-007: the reassignment DTO refuses a malformed reason code and a missing principal', () => {
    expect(
      validateSync(reassignBody({ reason_code: 'left school' })),
    ).not.toHaveLength(0);
    expect(
      validateSync(reassignBody({ to_principal_id: 'not-a-uuid' })),
    ).not.toHaveLength(0);
    expect(validateSync(reassignBody())).toHaveLength(0);
  });

  it("FR-006: reassigning withdraws the outgoing assignee's live shares in the same transaction and records the count", async () => {
    const h = harness();
    await h.reassign.reassign(opener, CASE_ID, reassignBody());
    expect(h.tx.counseling_support_actions.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        case_id: CASE_ID,
        shared_by: CURRENT,
        revoked_at: null,
      },
      data: { revoked_at: expect.any(Date) },
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ shares_withdrawn: 2 }),
      }),
      { tx: h.tx },
    );
  });

  it('FR-004 and FR-007: opening and reassignment are guarded by the idempotency key', () => {
    const guards = (name: keyof CounselingCasesController) =>
      Reflect.getMetadata(
        '__guards__',
        CounselingCasesController.prototype[name],
      ) as unknown[];
    expect(guards('openCase')).toContain(CounselingIdempotencyGuard);
    expect(guards('reassign')).toContain(CounselingIdempotencyGuard);
  });
});
