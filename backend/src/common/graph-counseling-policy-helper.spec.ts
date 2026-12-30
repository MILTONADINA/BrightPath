import { HttpException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  COUNSELING_CAPABILITY,
  type CounselingCapabilityService,
} from '../counseling/counseling-capability.service';
import { requireCaseAccess } from '../counseling/counseling-case-access.helper';
import {
  noteRequestDigest,
  toNoteVersionDto,
} from '../counseling/counseling-case-notes.helper';
import { decideDisclosureRecord } from '../counseling/counseling-disclosure-decision.helper';
import { completeRequest } from '../counseling/counseling-disclosure.helper';
import {
  referralRequestDigest,
  referrerRelatesToLearner,
  toReferralStatusDto,
} from '../counseling/counseling-referral.helper';
import {
  expireSafeguardingHold,
  resolveHoldRetention,
} from '../counseling/counseling-safeguarding-expiry.helper';
import {
  holdAudit,
  toHoldDto,
} from '../counseling/counseling-safeguarding.helper';
import {
  toSafetyDto,
  toShareDto,
  withdrawSupportShares,
} from '../counseling/counseling-support-plan.helper';
import type { CreateReferralDto } from '../counseling/dto/referral.dto';
import type { RequestDisclosureDto } from '../counseling/dto/disclosure.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * BPA-COUNSELING D2 (features/feature-10-counseling.md, graph task
 * PRODUCT-D2-BPA-COUNSELING): the pure counseling policy layer. Each case drives
 * the real decision helpers in backend/src/counseling with an in-memory table
 * fake that applies Prisma-style `where` filters, so the helpers' own scope,
 * capability and assignment predicates decide the outcome.
 */
const TENANT = '10000000-0000-4000-8000-0000000d2a01';
const SCHOOL = '20000000-0000-4000-8000-0000000d2d01';
const CASE_K = '60000000-0000-4000-8000-0000000d2e01';
const LEARNER = '50000000-0000-4000-8000-0000000d2b01';
const TEACHER_T = '30000000-0000-4000-8000-0000000d2a02';
const COUNSELLOR_C = '30000000-0000-4000-8000-0000000d2a03';
const ADMIN_M = '30000000-0000-4000-8000-0000000d2a04';
const AUTHORIZER_D = '30000000-0000-4000-8000-0000000d2a05';
const UNASSIGNED_P = '30000000-0000-4000-8000-0000000d2a06';
const OTHER_TEACHER = '30000000-0000-4000-8000-0000000d2a07';
const NOTE_TEXT = 'SENTINEL-NOTE-confidential wording';
const ACTION_TEXT = 'SENTINEL-ACTION seat near the door';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function isOperator(want: object): boolean {
  return ['in', 'lte', 'not'].some((op) => op in want);
}

/** Prisma-style where matching: equality, null, `in`, `lte`, nested relation. */
function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    const have = row[key];
    if (want === null) return have == null;
    if (want instanceof Date) {
      return have instanceof Date && have.getTime() === want.getTime();
    }
    if (typeof want === 'object' && isOperator(want)) {
      const op = want as { in?: unknown[]; lte?: Date };
      if (op.in) return op.in.includes(have);
      if (op.lte) return have instanceof Date && have <= op.lte;
      return false;
    }
    if (typeof want === 'object') {
      return (
        typeof have === 'object' &&
        have !== null &&
        matches(have as Row, want as Where)
      );
    }
    return have === want;
  });
}

function project(row: Row | null, select?: Record<string, boolean>) {
  if (!row || !select) return row;
  return Object.fromEntries(Object.keys(select).map((k) => [k, row[k]]));
}

/** One in-memory table with the Prisma delegate calls the helpers make. */
function table(rows: Row[]) {
  return {
    rows,
    findFirst: jest.fn(
      async ({ where, select }: { where: Where; select?: never }) =>
        project(rows.find((r) => matches(r, where)) ?? null, select),
    ),
    updateMany: jest.fn(
      async ({ where, data }: { where: Where; data: Row }) => {
        const hit = rows.filter((r) => matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      },
    ),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  };
}

/** Grants are keyed by actor; a role label is never consulted. */
function capabilities(grants: Record<string, string[]>) {
  return {
    has: jest.fn(
      async (tenant: string, school: string, actor: string, id: string) =>
        tenant === TENANT &&
        school === SCHOOL &&
        (grants[actor] ?? []).includes(id),
    ),
  } as unknown as CounselingCapabilityService;
}

function auditStub() {
  return {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
}

function caseDb() {
  return {
    counseling_cases: table([
      { id: CASE_K, tenant_id: TENANT, organization_id: SCHOOL },
    ]),
    counseling_case_assignments: table([
      {
        id: 'assignment-c',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        case_id: CASE_K,
        professional_principal_id: COUNSELLOR_C,
        effective_to: null,
      },
      {
        id: 'assignment-ended',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        case_id: CASE_K,
        professional_principal_id: UNASSIGNED_P,
        effective_to: new Date('2026-10-01T00:00:00.000Z'),
      },
    ]),
  };
}

async function refusal(run: Promise<unknown>): Promise<HttpException> {
  const err = await run.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(HttpException);
  return err as HttpException;
}

const NOT_FOUND_BODY = {
  statusCode: 404,
  error: 'Not Found',
  code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
  message: 'Counseling case not found.',
};

const referralDto = (over: Partial<CreateReferralDto> = {}) =>
  ({
    learner_id: LEARNER,
    category_code: 'wellbeing',
    reason_short: 'Quiet this week',
    intent_id: '70000000-0000-4000-8000-0000000d2f01',
    ...over,
  }) as CreateReferralDto;

/** Staff and class enrolments: teacher T is class teacher of L's section. */
function relationDb() {
  return {
    staff: table([
      {
        id: 'staff-t',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: TEACHER_T,
      },
      {
        id: 'staff-other',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: OTHER_TEACHER,
      },
    ]),
    student_enrollments: table([
      {
        id: 'enrolment-1',
        tenant_id: TENANT,
        student_id: LEARNER,
        deleted_at: null,
        class_sections: { class_teacher_id: 'staff-t' },
      },
    ]),
  };
}

describe('graph counseling policy helper', () => {
  it('BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note', async () => {
    const db = caseDb();
    const audit = auditStub();
    // M carries the legacy ADMIN label but no case capability; P holds the
    // capability but only an ended assignment; C holds both.
    const deps = {
      capability: capabilities({
        [TEACHER_T]: [COUNSELING_CAPABILITY.REFERRAL_CREATE],
        [ADMIN_M]: [],
        [UNASSIGNED_P]: [COUNSELING_CAPABILITY.NOTE_READ],
        [COUNSELLOR_C]: [COUNSELING_CAPABILITY.NOTE_READ],
      }),
      audit: audit as unknown as AuditService,
    };
    const read = (actorId: string) =>
      requireCaseAccess(db as never, deps, {
        tenantId: TENANT,
        actorId,
        caseId: CASE_K,
        capability: COUNSELING_CAPABILITY.NOTE_READ,
        operation: 'counseling.note.list',
      });

    for (const actor of [TEACHER_T, ADMIN_M, UNASSIGNED_P]) {
      const err = await refusal(read(actor));
      expect(err.getStatus()).toBe(404);
      // The refusal reveals neither the note's existence nor the case id.
      expect(err.getResponse()).toEqual(NOT_FOUND_BODY);
    }
    expect(audit.log).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(audit.log.mock.calls)).not.toContain(CASE_K);
    expect(audit.log.mock.calls[0][0].changes).toEqual({
      category: 'note',
      scope: 'case_denied',
      purpose: COUNSELING_CAPABILITY.NOTE_READ,
      operation: 'counseling.note.list',
    });

    // The assigned professional receives only the minimum case handle.
    await expect(read(COUNSELLOR_C)).resolves.toEqual({
      id: CASE_K,
      organization_id: SCHOOL,
    });

    // Amendment is a new version linked to the original, never a rewrite.
    const original = { body: NOTE_TEXT };
    const amendment = { body: `${NOTE_TEXT} (amended)`, base_version: 1 };
    expect(noteRequestDigest(CASE_K, amendment)).not.toBe(
      noteRequestDigest(CASE_K, original),
    );
    const amended = toNoteVersionDto(
      {
        id: 'note-2',
        version: 2,
        prev_version_id: 'note-1',
        author_principal_id: COUNSELLOR_C,
        body_encrypted: 'enc',
        request_digest: noteRequestDigest(CASE_K, amendment),
        created_at: new Date('2026-11-12T09:00:00.000Z'),
      },
      amendment.body,
    );
    expect(amended).toMatchObject({ version: 2, prev_version_id: 'note-1' });
    expect(amended).not.toHaveProperty('body_encrypted');
    expect(amended).not.toHaveProperty('request_digest');
  });

  it('BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status', async () => {
    // The stored referral carries every column a careless projection could leak.
    const stored = {
      id: 'referral-1',
      status: 'submitted',
      status_at: new Date('2026-11-12T08:00:00.000Z'),
      request_digest: referralRequestDigest(referralDto()),
      learner_id: LEARNER,
      category_code: 'wellbeing',
      reason_short: 'Quiet this week',
      intent_id: '70000000-0000-4000-8000-0000000d2f01',
    };
    const projection = toReferralStatusDto(stored);
    expect(projection).toEqual({
      id: 'referral-1',
      status: 'submitted',
      status_at: '2026-11-12T08:00:00.000Z',
    });

    // Notes and the case summary are separate partitions the referrer lacks.
    const db = caseDb();
    const audit = auditStub();
    const deps = {
      capability: capabilities({
        [TEACHER_T]: [COUNSELING_CAPABILITY.REFERRAL_CREATE],
      }),
      audit: audit as unknown as AuditService,
    };
    for (const [capability, operation] of [
      [COUNSELING_CAPABILITY.NOTE_READ, 'counseling.note.list'],
      [COUNSELING_CAPABILITY.CASE_READ, 'counseling.case.read'],
    ]) {
      const err = await refusal(
        requireCaseAccess(db as never, deps, {
          tenantId: TENANT,
          actorId: TEACHER_T,
          caseId: CASE_K,
          capability,
          operation,
        }),
      );
      expect(err.getResponse()).toEqual(NOT_FOUND_BODY);
    }

    // No risk score: the referral relationship reads only staff and enrolments.
    const relation = relationDb();
    await expect(
      referrerRelatesToLearner(
        relation as never,
        TENANT,
        SCHOOL,
        TEACHER_T,
        LEARNER,
      ),
    ).resolves.toBe(true);
    expect(Object.keys(relation).sort()).toEqual([
      'staff',
      'student_enrollments',
    ]);

    // Emergency disclosure needs the separate authorize purpose, which neither
    // the referral nor the request capability implies.
    expect(new Set(Object.values(COUNSELING_CAPABILITY)).size).toBe(
      Object.values(COUNSELING_CAPABILITY).length,
    );
    const authorize = await refusal(
      requireCaseAccess(db as never, deps, {
        tenantId: TENANT,
        actorId: TEACHER_T,
        caseId: CASE_K,
        capability: COUNSELING_CAPABILITY.DISCLOSE_AUTHORIZE,
        operation: 'counseling.disclosure.decide',
        requireAssignment: false,
      }),
    );
    expect(authorize.getStatus()).toBe(404);
    expect(() =>
      completeRequest({
        urgency: 'EMERGENCY',
        reason: 'urgent',
        recipient: 'district office',
        fields: ['status'],
      } as RequestDisclosureDto),
    ).toThrow(DomainException);
  });

  it('BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case', async () => {
    // Emergency without a lawful basis: refused as incomplete (422).
    let err: unknown = null;
    try {
      completeRequest({
        urgency: 'EMERGENCY',
        reason: 'Immediate danger reported',
        recipient: 'District welfare office',
        fields: ['case_summary', 'notes', 'safeguarding'],
        intent_id: '90000000-0000-4000-8000-0000000d2401',
      } as RequestDisclosureDto);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE,
    );
    expect((err as DomainException).getStatus()).toBe(422);

    // All four elements present: exactly those are recorded, trimmed.
    expect(
      completeRequest({
        reason: '  Referral to clinic  ',
        recipient: ' District clinic ',
        lawful_basis_code: 'VITAL_INTEREST',
        fields: ['status'],
      } as RequestDisclosureDto),
    ).toEqual({
      reason: 'Referral to clinic',
      recipient: 'District clinic',
      lawful_basis_code: 'VITAL_INTEREST',
      fields: ['status'],
    });

    // A recorded request rejected by the separate authorizer stays private.
    const db = {
      ...caseDb(),
      counseling_disclosures: table([
        {
          id: 'disclosure-1',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          case_id: CASE_K,
          state: 'PENDING',
          reason: 'Referral to clinic',
          recipient: 'District clinic',
          lawful_basis_code: 'VITAL_INTEREST',
          fields: ['status'],
          requested_by: COUNSELLOR_C,
          decision_intent_id: null,
          decision_digest: null,
          decided_at: null,
        },
      ]),
      counseling_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          version: 1,
          lawful_bases: ['VITAL_INTEREST'],
          separation_of_duty_required: true,
        }),
      },
    };
    const deps = {
      prisma: {
        ...db,
        $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(db)),
      } as unknown as PrismaService,
      audit: auditStub() as unknown as AuditService,
      capability: capabilities({
        [AUTHORIZER_D]: [COUNSELING_CAPABILITY.DISCLOSE_AUTHORIZE],
        [COUNSELLOR_C]: [
          COUNSELING_CAPABILITY.DISCLOSE_REQUEST,
          COUNSELING_CAPABILITY.DISCLOSE_AUTHORIZE,
        ],
      }),
    };
    const decide = (actorId: string, intent: string) =>
      decideDisclosureRecord(
        deps,
        { tenantId: TENANT, actorId },
        CASE_K,
        'disclosure-1',
        {
          decision: 'REJECT',
          policy_reason_code: 'NOT_NECESSARY',
          intent_id: intent,
        },
      );
    // The requester cannot also decide when policy requires separation.
    const sod = await refusal(
      decide(COUNSELLOR_C, '90000000-0000-4000-8000-0000000d2402'),
    );
    expect((sod as DomainException).code).toBe(
      ErrorCode.COUNSELING_SEPARATION_OF_DUTY_VIOLATED,
    );
    const decided = await decide(
      AUTHORIZER_D,
      '90000000-0000-4000-8000-0000000d2403',
    );
    expect(decided.state).toBe('REJECTED');
    expect(JSON.stringify(decided)).not.toContain('District clinic');
    expect(db.counseling_disclosures.rows[0]).toMatchObject({
      state: 'REJECTED',
      decided_by: AUTHORIZER_D,
      reason: 'Referral to clinic',
      recipient: 'District clinic',
      lawful_basis_code: 'VITAL_INTEREST',
      fields: ['status'],
    });
  });

  it('BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated', async () => {
    // One intent, one effect: a replay carries the same digest; other content conflicts.
    expect(referralRequestDigest(referralDto())).toBe(
      referralRequestDigest(referralDto()),
    );
    expect(referralRequestDigest(referralDto())).not.toBe(
      referralRequestDigest(referralDto({ category_code: 'academic' })),
    );

    // Only a current class-teacher relationship admits a referral.
    const db = relationDb();
    await expect(
      referrerRelatesToLearner(db as never, TENANT, SCHOOL, TEACHER_T, LEARNER),
    ).resolves.toBe(true);
    await expect(
      referrerRelatesToLearner(
        db as never,
        TENANT,
        SCHOOL,
        OTHER_TEACHER,
        LEARNER,
      ),
    ).resolves.toBe(false);
    await expect(
      referrerRelatesToLearner(db as never, TENANT, SCHOOL, ADMIN_M, LEARNER),
    ).resolves.toBe(false);
    // The decision reads no grade, attendance, health or finance table.
    expect(Object.keys(db).sort()).toEqual(['staff', 'student_enrollments']);

    const projection = toReferralStatusDto({
      id: 'referral-1',
      status: 'submitted',
      status_at: new Date('2026-11-12T08:00:00.000Z'),
      request_digest: 'digest',
    });
    expect(Object.keys(projection).sort()).toEqual([
      'id',
      'status',
      'status_at',
    ]);
    for (const leak of ['notes', 'risk', 'risk_label', 'health', 'finance']) {
      expect(projection).not.toHaveProperty(leak);
    }
  });

  it('BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it', async () => {
    const holds = table([
      {
        id: 'hold-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        case_id: CASE_K,
        purpose: 'SAFEGUARDING_EVIDENCE',
        retention_authority_ref: 'RET-AUTH-2026-07',
        legal_hold: true,
        state: 'ACTIVE',
        request_digest: 'digest',
        placed_at: new Date('2026-01-01T00:00:00.000Z'),
        released_at: null,
        expires_at: new Date('2026-06-01T00:00:00.000Z'),
      },
    ]);
    const tx = { counseling_safeguarding_holds: holds };
    const deps = {
      prisma: {
        ...tx,
        $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
      } as unknown as PrismaService,
      audit: auditStub() as unknown as AuditService,
    };
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      caseId: CASE_K,
      holdId: 'hold-1',
    };
    // Even with an approved retention that has elapsed, a legal hold blocks expiry.
    const approved = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      policyVersionId: 'policy-1',
    };
    const now = new Date('2026-12-01T00:00:00.000Z');
    const err = await refusal(
      expireSafeguardingHold(deps, scope, approved, now),
    );
    expect((err as DomainException).code).toBe(
      ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE,
    );
    expect(holds.updateMany).not.toHaveBeenCalled();
    expect(holds.delete).not.toHaveBeenCalled();
    expect(holds.deleteMany).not.toHaveBeenCalled();
    expect(holds.rows[0].state).toBe('ACTIVE');

    // Without a legal hold, no approved retention exists today: disabled no-op.
    holds.rows[0].legal_hold = false;
    expect(resolveHoldRetention()).toBeNull();
    await expect(
      expireSafeguardingHold(deps, scope, resolveHoldRetention(), now),
    ).resolves.toEqual({
      enabled: false,
      code: ErrorCode.COUNSELING_POLICY_ABSENT,
      expired: false,
      state: 'ACTIVE',
    });
    // Under an approved retention, expiry marks state only; evidence is kept.
    await expect(
      expireSafeguardingHold(deps, scope, approved, now),
    ).resolves.toMatchObject({ expired: true, state: 'EXPIRED' });
    expect(holds.rows).toHaveLength(1);
    expect(holds.delete).not.toHaveBeenCalled();

    // The hold projection and its audit fact carry no evidence or case id.
    const dto = toHoldDto(holds.rows[0] as never);
    expect(dto).not.toHaveProperty('case_id');
    expect(dto).not.toHaveProperty('request_digest');
    expect(JSON.stringify(dto)).not.toContain(NOTE_TEXT);
    const fact = holdAudit(TENANT, COUNSELLOR_C, 'READ', 'hold.list', 'x');
    expect(JSON.stringify(fact)).not.toContain(CASE_K);

    // A referrer reading held evidence gets the case 404 before any hold read.
    const access = await refusal(
      requireCaseAccess(
        caseDb() as never,
        {
          capability: capabilities({
            [TEACHER_T]: [COUNSELING_CAPABILITY.REFERRAL_CREATE],
          }),
          audit: auditStub() as unknown as AuditService,
        },
        {
          tenantId: TENANT,
          actorId: TEACHER_T,
          caseId: CASE_K,
          capability: COUNSELING_CAPABILITY.SAFEGUARDING_READ,
          operation: 'counseling.safeguarding.list',
        },
      ),
    );
    expect(access.getResponse()).toEqual(NOT_FOUND_BODY);
  });

  it('BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case', async () => {
    const shareRow = (id: string, revoked: Date | null) => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      case_id: CASE_K,
      recipient_principal_id: TEACHER_T,
      action_text_encrypted: `enc(${ACTION_TEXT})`,
      consent_ref: 'CONSENT-2026-0100',
      shared_by: COUNSELLOR_C,
      revoked_at: revoked,
    });
    const earlier = new Date('2026-11-01T00:00:00.000Z');
    const db = {
      counseling_support_actions: table([
        shareRow('share-1', null),
        shareRow('share-0', earlier),
      ]),
      counseling_safety_actions: table([]),
    };

    // The recipient projection has no action text, consent or case detail.
    const shared = toShareDto(db.counseling_support_actions.rows[0] as never);
    expect(shared).toEqual({
      id: 'share-1',
      recipient_principal_id: TEACHER_T,
      state: 'SHARED',
    });
    for (const leak of [ACTION_TEXT, CASE_K, LEARNER, 'CONSENT']) {
      expect(JSON.stringify(shared)).not.toContain(leak);
    }

    // Consent or assignment change: only the live share is withdrawn, once.
    const at = new Date('2026-11-20T00:00:00.000Z');
    await expect(
      withdrawSupportShares(db as never, TENANT, CASE_K, COUNSELLOR_C, at),
    ).resolves.toBe(1);
    expect(db.counseling_support_actions.rows[0].revoked_at).toBe(at);
    expect(db.counseling_support_actions.rows[1].revoked_at).toBe(earlier);
    expect(
      toShareDto(db.counseling_support_actions.rows[0] as never).state,
    ).toBe('WITHDRAWN');
    await expect(
      withdrawSupportShares(db as never, TENANT, CASE_K, COUNSELLOR_C, at),
    ).resolves.toBe(0);

    // A withdrawal never reaches the safety-action partition.
    expect(db.counseling_safety_actions.updateMany).not.toHaveBeenCalled();
    expect(
      toSafetyDto({
        id: 'safety-1',
        action_code: 'WELFARE_CHECK',
        recipient_principal_id: TEACHER_T,
      }),
    ).toEqual({
      id: 'safety-1',
      action_code: 'WELFARE_CHECK',
      recipient_principal_id: TEACHER_T,
      state: 'RECORDED',
    });
  });
});
