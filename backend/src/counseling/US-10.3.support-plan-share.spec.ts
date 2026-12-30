import { plainToInstance } from 'class-transformer';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseReassignService } from './counseling-case-reassign.service';
import { CounselingSafetyActionService } from './counseling-safety-action.service';
import { CounselingSupportActionService } from './counseling-support-action.service';
import { ReassignCaseDto } from './dto/case-open.dto';
import { SafetyActionDto, ShareSupportActionDto } from './dto/support-plan.dto';

/**
 * US-10.3: share a support plan with recipient-specific boundaries.
 * Scenario BP-COUNSEL-SUPPORT-PLAN-AC-001.
 */
const TENANT = '10000000-0000-4000-8000-0000000030a1';
const SCHOOL = '20000000-0000-4000-8000-0000000030d1';
const CASE_ID = '60000000-0000-4000-8000-0000000030e2';
const REFERRAL_ID = '60000000-0000-4000-8000-0000000030e1';
const LEARNER = '50000000-0000-4000-8000-0000000030b1';
const TEACHER_T = '30000000-0000-4000-8000-0000000030a2';
const COUNSELLOR = '30000000-0000-4000-8000-0000000030a3';
const SUCCESSOR = '30000000-0000-4000-8000-0000000030a4';
const LEAD = '30000000-0000-4000-8000-0000000030a5';
const ACTION_TEXT = 'Seat near the door during tests';

const counsellor: CounselingActor = { tenantId: TENANT, actorId: COUNSELLOR };
const lead: CounselingActor = { tenantId: TENANT, actorId: LEAD };

interface ShareRow {
  id: string;
  tenant_id: string;
  case_id: string;
  recipient_principal_id: string;
  action_text_encrypted: string;
  shared_by: string;
  revoked_at: Date | null;
  intent_id: string;
  request_digest: string;
}

/** One in-memory case store shared by the share, safety and reassign services. */
function world(options: { capabilities?: string[] } = {}) {
  const granted = new Set(
    options.capabilities ?? [
      'counseling.plan.write',
      'counseling.safety.act',
      'counseling.case.reassign',
    ],
  );
  const shares: ShareRow[] = [];
  const safety: Record<string, unknown>[] = [];
  let assignee = COUNSELLOR;
  const matches = (row: ShareRow, where: Partial<ShareRow>) =>
    Object.entries(where).every(
      ([key, value]) =>
        (row as unknown as Record<string, unknown>)[key] === value,
    );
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
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) => {
        if (where.intent_id !== undefined) return Promise.resolve(null);
        if (
          where.professional_principal_id !== undefined &&
          where.professional_principal_id !== assignee
        ) {
          return Promise.resolve(null);
        }
        return Promise.resolve({
          id: 'assignment-1',
          professional_principal_id: assignee,
        });
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        assignee = data.professional_principal_id as string;
        return Promise.resolve({
          id: 'assignment-2',
          effective_from: new Date('2026-11-12T09:00:00.000Z'),
          ...data,
        });
      }),
    },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-t' }) },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'enrolment-1' }),
    },
    counseling_support_actions: {
      findFirst: jest.fn(({ where }: { where: Partial<ShareRow> }) =>
        Promise.resolve(shares.find((row) => matches(row, where)) ?? null),
      ),
      create: jest.fn(
        ({ data }: { data: Omit<ShareRow, 'id' | 'revoked_at'> }) => {
          const row = {
            id: `share-${shares.length + 1}`,
            revoked_at: null,
            ...data,
          };
          shares.push(row);
          return Promise.resolve(row);
        },
      ),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: Partial<ShareRow>;
          data: Partial<ShareRow>;
        }) => {
          const hit = shares.filter((row) => matches(row, where));
          hit.forEach((row) => Object.assign(row, data));
          return Promise.resolve({ count: hit.length });
        },
      ),
    },
    counseling_safety_actions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `safety-${safety.length + 1}`, ...data };
        safety.push(row);
        return Promise.resolve(row);
      }),
    },
  };
  const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn(
      (_tenant: string, _school: string, _actor: string, id: string) =>
        Promise.resolve(granted.has(id)),
    ),
  } as unknown as CounselingCapabilityService;
  const encryption = {
    encrypt: jest.fn((text: string) => `enc(${text})`),
    decrypt: jest.fn((text: string) => text.slice(4, -1)),
  };
  const auditService = audit as unknown as AuditService;
  return {
    tx,
    shares,
    safety,
    audit,
    share: new CounselingSupportActionService(
      prisma as never,
      encryption as never,
      auditService,
      capability,
    ),
    safetyService: new CounselingSafetyActionService(
      prisma as never,
      auditService,
      capability,
    ),
    reassign: new CounselingCaseReassignService(
      prisma as never,
      auditService,
      capability,
    ),
    /** What teacher T may see: live shares addressed to T, as the projection. */
    liveFor: (principal: string) =>
      shares.filter(
        (row) => row.recipient_principal_id === principal && !row.revoked_at,
      ),
  };
}

const shareBody = (over: Partial<ShareSupportActionDto> = {}) =>
  plainToInstance(ShareSupportActionDto, {
    action: ACTION_TEXT,
    recipient_principal_id: TEACHER_T,
    consent_ref: 'CONSENT-2026-0100',
    intent_id: '90000000-0000-4000-8000-000000003001',
    ...over,
  });

const safetyBody = () =>
  plainToInstance(SafetyActionDto, {
    action_code: 'WELFARE_CHECK',
    recipient_principal_id: TEACHER_T,
    intent_id: '90000000-0000-4000-8000-000000003002',
  });

describe('US-10.3 BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case', () => {
  it('a support action shared with a teacher excludes confidential case detail', async () => {
    const w = world();
    const shared = await w.share.share(counsellor, CASE_ID, shareBody());
    expect(shared).toEqual({
      id: 'share-1',
      recipient_principal_id: TEACHER_T,
      state: 'SHARED',
    });
    const text = JSON.stringify(shared);
    expect(text).not.toContain(ACTION_TEXT);
    expect(text).not.toContain(CASE_ID);
    expect(text).not.toContain(LEARNER);
    expect(text).not.toContain('CONSENT');
    // The stored action text is encrypted; no note or plan table is touched.
    expect(w.shares[0].action_text_encrypted).toBe(`enc(${ACTION_TEXT})`);
    expect(w.liveFor(TEACHER_T)).toHaveLength(1);
  });

  it('refuses a recipient who is not a class teacher of the learner and writes nothing', async () => {
    const w = world();
    w.tx.student_enrollments.findFirst.mockResolvedValueOnce(null);
    const err = await w.share
      .share(counsellor, CASE_ID, shareBody())
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.COUNSELING_RECIPIENT_NOT_RELATED,
    );
    expect(w.shares).toHaveLength(0);
  });

  it('changed consent removes the view: the withdrawal after consent revocation ends T’s share', async () => {
    const w = world();
    const shared = await w.share.share(counsellor, CASE_ID, shareBody());
    await w.share.withdraw(counsellor, CASE_ID, shared.id);
    expect(w.liveFor(TEACHER_T)).toHaveLength(0);
    // A repeated withdrawal changes nothing and writes no second audit fact.
    const audits = w.audit.logAwait.mock.calls.length;
    await w.share.withdraw(counsellor, CASE_ID, shared.id);
    expect(w.audit.logAwait.mock.calls.length).toBe(audits);
  });

  it('changed case assignment removes the view: reassignment withdraws the outgoing assignee’s shares in the same transaction', async () => {
    const w = world();
    await w.share.share(counsellor, CASE_ID, shareBody());
    const dto = plainToInstance(ReassignCaseDto, {
      from_principal_id: COUNSELLOR,
      to_principal_id: SUCCESSOR,
      reason_code: 'CASELOAD',
      intent_id: '90000000-0000-4000-8000-000000003003',
    });
    await w.reassign.reassign(lead, CASE_ID, dto);
    expect(w.liveFor(TEACHER_T)).toHaveLength(0);
    expect(w.audit.logAwait).toHaveBeenLastCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ shares_withdrawn: 1 }),
      }),
      expect.anything(),
    );
  });

  it('without suppressing necessary authorized safety action: a safety action still succeeds after the share is withdrawn', async () => {
    const w = world();
    const shared = await w.share.share(counsellor, CASE_ID, shareBody());
    await w.share.withdraw(counsellor, CASE_ID, shared.id);
    const before = w.tx.counseling_support_actions.findFirst.mock.calls.length;
    const recorded = await w.safetyService.record(
      counsellor,
      CASE_ID,
      safetyBody(),
    );
    expect(recorded.state).toBe('RECORDED');
    expect(w.safety).toHaveLength(1);
    // The safety path reads no share row, so revocation cannot block it.
    expect(w.tx.counseling_support_actions.findFirst.mock.calls.length).toBe(
      before,
    );
  });

  it('withdrawal and sharing need the plan capability and the current assignment; refusal is the case 404', async () => {
    const w = world({ capabilities: ['counseling.safety.act'] });
    const err = await w.share
      .share(counsellor, CASE_ID, shareBody())
      .catch((e: unknown) => e);
    expect((err as { getStatus: () => number }).getStatus()).toBe(404);
    expect(w.shares).toHaveLength(0);
  });
});
