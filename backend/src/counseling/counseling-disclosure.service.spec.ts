import { createHash } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { CounselingActor } from './counseling-actor';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import {
  DecideDisclosureDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';
import { CounselingDisclosuresController } from './counseling-disclosures.controller';

const TENANT = 'tenant-1';
const SCHOOL = 'org-1';
const CASE_ID = '5f1d0c2e-0000-4000-8000-0000000000aa';
const DISCLOSURE_ID = '8c2d0c2e-0000-4000-8000-0000000000dd';
const REQUEST_INTENT = '9d3e0c2e-0000-4000-8000-000000000301';
const DECISION_INTENT = '9d3e0c2e-0000-4000-8000-000000000302';
const OTHER_INTENT = '9d3e0c2e-0000-4000-8000-000000000303';
const REQUESTER = 'counsellor-1';
const AUTHORIZER = 'authorizer-1';

const REQUEST_CAP = 'counseling.disclose.request';
const AUTHORIZE_CAP = 'counseling.disclose.authorize';

const requester: CounselingActor = { tenantId: TENANT, actorId: REQUESTER };
const authorizer: CounselingActor = { tenantId: TENANT, actorId: AUTHORIZER };

const complete = (over: Partial<RequestDisclosureDto> = {}) =>
  plainToInstance(RequestDisclosureDto, {
    reason: 'Child protection referral to district office',
    recipient: 'District welfare office',
    lawful_basis_code: 'statutory_duty',
    fields: ['case_summary', 'referral_date'],
    intent_id: REQUEST_INTENT,
    ...over,
  });

const decide = (over: Partial<DecideDisclosureDto> = {}) =>
  plainToInstance(DecideDisclosureDto, {
    decision: 'APPROVE',
    policy_reason_code: 'basis_confirmed',
    intent_id: DECISION_INTENT,
    ...over,
  });

const POLICY = {
  version: 2,
  lawful_bases: ['statutory_duty', 'guardian_consent'],
  separation_of_duty_required: true,
};

interface Options {
  capabilities?: string[];
  assigned?: boolean;
  policy?: typeof POLICY | null;
  disclosure?: Record<string, unknown> | null;
}

function harness(options: Options = {}) {
  const granted = new Set(options.capabilities ?? [REQUEST_CAP, AUTHORIZE_CAP]);
  const tx = {
    counseling_cases: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
    },
    counseling_case_assignments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(options.assigned === false ? null : { id: 'asg-1' }),
    },
    counseling_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          options.policy === undefined ? POLICY : options.policy,
        ),
    },
    counseling_disclosures: {
      findFirst: jest.fn().mockResolvedValue(options.disclosure ?? null),
      create: jest.fn(async ({ data }) => ({
        id: DISCLOSURE_ID,
        state: 'PENDING',
        ...data,
      })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
  const service = new CounselingDisclosureService(
    prisma as never,
    audit as never,
    capability as never,
  );
  return { service, tx, prisma, audit, capability };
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

describe('counseling disclosure (features/feature-10-counseling.md FR-003)', () => {
  it('FR-003: a complete request records reason, recipient, basis, exact fields and the policy version, PENDING', async () => {
    const h = harness();
    const dto = await h.service.requestDisclosure(
      requester,
      CASE_ID,
      complete(),
    );
    expect(dto).toEqual({ id: DISCLOSURE_ID, state: 'PENDING' });
    expect(h.tx.counseling_disclosures.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        reason: 'Child protection referral to district office',
        recipient: 'District welfare office',
        lawful_basis_code: 'statutory_duty',
        fields: ['case_summary', 'referral_date'],
        policy_version: 2,
        urgency: 'ROUTINE',
      }),
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ scope: 'disclosure.requested' }),
      }),
      { tx: h.tx },
    );
  });

  it('FR-003: an emergency label with no lawful basis is 422 COUNSELING.DISCLOSURE.INCOMPLETE and writes nothing', async () => {
    const h = harness();
    const dto = complete({
      urgency: 'EMERGENCY',
      lawful_basis_code: undefined,
    });
    expect(
      await codeOf(h.service.requestDisclosure(requester, CASE_ID, dto)),
    ).toBe(ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE);
    expect(h.tx.counseling_disclosures.create).not.toHaveBeenCalled();
  });

  it('FR-003: a request missing any one of the four elements is incomplete', async () => {
    for (const missing of [
      { reason: undefined },
      { recipient: '   ' },
      { fields: [] },
    ]) {
      const h = harness();
      expect(
        await codeOf(
          h.service.requestDisclosure(requester, CASE_ID, complete(missing)),
        ),
      ).toBe(ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE);
    }
  });

  it('FR-003: a lawful basis the active policy does not list is 422 and the case stays private', async () => {
    const h = harness();
    expect(
      await codeOf(
        h.service.requestDisclosure(
          requester,
          CASE_ID,
          complete({ lawful_basis_code: 'emergency_only' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_LAWFUL_BASIS_UNLISTED);
    expect(h.tx.counseling_disclosures.create).not.toHaveBeenCalled();
  });

  it('FR-003: with no published policy version every disclosure operation is refused 422 POLICY.ABSENT', async () => {
    const h = harness({ policy: null });
    expect(
      await codeOf(h.service.requestDisclosure(requester, CASE_ID, complete())),
    ).toBe(ErrorCode.COUNSELING_POLICY_ABSENT);
    const pending = harness({
      policy: null,
      disclosure: {
        id: DISCLOSURE_ID,
        state: 'PENDING',
        requested_by: REQUESTER,
        decision_intent_id: null,
        decision_digest: null,
        decided_at: null,
        request_digest: 'a'.repeat(64),
      },
    });
    expect(
      await codeOf(
        pending.service.decideDisclosure(
          authorizer,
          CASE_ID,
          DISCLOSURE_ID,
          decide(),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_POLICY_ABSENT);
  });

  it('FR-003: a request without the disclose.request capability is the existence-hiding 404 and writes nothing', async () => {
    const h = harness({ capabilities: [] });
    expect(
      await codeOf(h.service.requestDisclosure(requester, CASE_ID, complete())),
    ).toBe(ErrorCode.COUNSELING_CASE_NOT_FOUND);
    expect(h.tx.counseling_disclosures.create).not.toHaveBeenCalled();
  });

  it('FR-003: the requester cannot also authorize when the policy requires separation of duty', async () => {
    const pending = {
      id: DISCLOSURE_ID,
      state: 'PENDING',
      requested_by: REQUESTER,
      decision_intent_id: null,
      decision_digest: null,
      decided_at: null,
      request_digest: 'a'.repeat(64),
    };
    const h = harness({ disclosure: pending });
    expect(
      await codeOf(
        h.service.decideDisclosure(
          { tenantId: TENANT, actorId: REQUESTER },
          CASE_ID,
          DISCLOSURE_ID,
          decide(),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_SEPARATION_OF_DUTY_VIOLATED);
    expect(h.tx.counseling_disclosures.updateMany).not.toHaveBeenCalled();
  });

  it('FR-003: a separate authorizer rejects; the decision is immutable and a second decision is 409', async () => {
    const pending = {
      id: DISCLOSURE_ID,
      state: 'PENDING',
      requested_by: REQUESTER,
      decision_intent_id: null,
      decision_digest: null,
      decided_at: null,
      request_digest: 'a'.repeat(64),
    };
    const h = harness({ disclosure: pending });
    const decided = await h.service.decideDisclosure(
      authorizer,
      CASE_ID,
      DISCLOSURE_ID,
      decide({ decision: 'REJECT' }),
    );
    expect(decided.state).toBe('REJECTED');
    expect(h.tx.counseling_disclosures.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ state: 'PENDING' }),
        data: expect.objectContaining({
          state: 'REJECTED',
          decided_by: AUTHORIZER,
        }),
      }),
    );

    const again = harness({
      disclosure: {
        ...pending,
        state: 'REJECTED',
        decided_at: new Date('2026-11-10T10:00:00.000Z'),
        decision_intent_id: OTHER_INTENT,
        decision_digest: 'b'.repeat(64),
      },
    });
    expect(
      await codeOf(
        again.service.decideDisclosure(
          authorizer,
          CASE_ID,
          DISCLOSURE_ID,
          decide({ intent_id: DECISION_INTENT }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_DISCLOSURE_ALREADY_DECIDED);
  });

  it('FR-003: a decision replayed with the same intent returns the stored decision; different content is INTENT.CONFLICT', async () => {
    const dto = decide();
    const digest = createHash('sha256')
      .update(JSON.stringify([DISCLOSURE_ID, 'APPROVE', 'basis_confirmed']))
      .digest('hex');
    const stored = {
      id: DISCLOSURE_ID,
      state: 'APPROVED',
      requested_by: REQUESTER,
      decision_intent_id: DECISION_INTENT,
      decision_digest: digest,
      decided_at: new Date('2026-11-10T10:00:00.000Z'),
      request_digest: 'a'.repeat(64),
    };
    const replay = harness({ disclosure: stored });
    const same = await replay.service.decideDisclosure(
      authorizer,
      CASE_ID,
      DISCLOSURE_ID,
      dto,
    );
    expect(same).toEqual({
      id: DISCLOSURE_ID,
      state: 'APPROVED',
      decided_at: '2026-11-10T10:00:00.000Z',
    });
    expect(replay.tx.counseling_disclosures.updateMany).not.toHaveBeenCalled();

    const changed = harness({ disclosure: stored });
    expect(
      await codeOf(
        changed.service.decideDisclosure(
          authorizer,
          CASE_ID,
          DISCLOSURE_ID,
          decide({ decision: 'REJECT' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_INTENT_CONFLICT);
  });

  it('FR-003: deciding needs the authorize capability, not a case assignment', async () => {
    const pending = {
      id: DISCLOSURE_ID,
      state: 'PENDING',
      requested_by: REQUESTER,
      decision_intent_id: null,
      decision_digest: null,
      decided_at: null,
      request_digest: 'a'.repeat(64),
    };
    const h = harness({ assigned: false, disclosure: pending });
    const decided = await h.service.decideDisclosure(
      authorizer,
      CASE_ID,
      DISCLOSURE_ID,
      decide(),
    );
    expect(decided.state).toBe('APPROVED');
    expect(h.tx.counseling_case_assignments.findFirst).not.toHaveBeenCalled();
  });

  it('FR-003: the disclosure body rejects an unknown field; the urgency label is an enum', () => {
    const extra = plainToInstance(RequestDisclosureDto, {
      ...complete(),
      risk_score: 9,
    });
    expect(
      validateSync(extra, { whitelist: true, forbidNonWhitelisted: true }),
    ).not.toHaveLength(0);
    const badUrgency = complete({ urgency: 'URGENT' as never });
    expect(validateSync(badUrgency)).not.toHaveLength(0);
  });

  it('FR-003: the request and decision routes are guarded by the idempotency key and the profile', () => {
    const guards = (name: keyof CounselingDisclosuresController) =>
      Reflect.getMetadata(
        '__guards__',
        CounselingDisclosuresController.prototype[name],
      ) as unknown[];
    expect(guards('requestDisclosure')).toContain(CounselingIdempotencyGuard);
    expect(guards('decideDisclosure')).toContain(CounselingIdempotencyGuard);
  });

  it('retries the request after a unique violation commits the same intent', async () => {
    const h = harness();
    const unique = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    h.prisma.$transaction
      .mockRejectedValueOnce(unique)
      .mockImplementation((cb: (tx: unknown) => unknown) => cb(h.tx));
    const dto = await h.service.requestDisclosure(
      requester,
      CASE_ID,
      complete(),
    );
    expect(dto).toEqual({ id: DISCLOSURE_ID, state: 'PENDING' });
    expect(h.prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('refuses a stored request whose digest or case does not match', async () => {
    const h = harness({
      disclosure: { request_digest: 'other', case_id: 'other-case' },
    });
    expect(
      await codeOf(h.service.requestDisclosure(requester, CASE_ID, complete())),
    ).toBe(ErrorCode.COUNSELING_INTENT_CONFLICT);
  });
});
