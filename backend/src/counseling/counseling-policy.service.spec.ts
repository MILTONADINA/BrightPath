import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { HttpException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { activePolicy } from './counseling-disclosure.helper';
import { CounselingActor } from './counseling-actor';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import { CounselingPolicyController } from './counseling-policy.controller';
import { CounselingPolicyService } from './counseling-policy.service';
import {
  policyDraftDigest,
  policyPublishDigest,
} from './counseling-policy.helper';
import {
  CounselingCreatePolicyDraftDto,
  PublishPolicyDraftDto,
} from './dto/policy.dto';

const TENANT = 'tenant-1';
const SCHOOL = '20000000-0000-4000-8000-0000000000c1';
const DRAFT_ID = '7a1d0c2e-0000-4000-8000-0000000000b1';
const VERSION_ID = '7a1d0c2e-0000-4000-8000-0000000000b2';
const DRAFT_INTENT = '9e4f0c2e-0000-4000-8000-000000000401';
const PUBLISH_INTENT = '9e4f0c2e-0000-4000-8000-000000000402';
const OTHER_INTENT = '9e4f0c2e-0000-4000-8000-000000000403';
const AUTHORITY = 'COUNSEL-DECISION-2026-11';
const DRAFTER = 'drafter-1';
const PUBLISHER = 'publisher-1';

const DRAFT_CAP = 'counseling.policy.draft';
const PUBLISH_CAP = 'counseling.policy.publish';

const drafter: CounselingActor = { tenantId: TENANT, actorId: DRAFTER };
const publisher: CounselingActor = { tenantId: TENANT, actorId: PUBLISHER };

const draftBody = (over: Partial<CounselingCreatePolicyDraftDto> = {}) =>
  plainToInstance(CounselingCreatePolicyDraftDto, {
    organization_id: SCHOOL,
    lawful_bases: ['statutory_duty', 'guardian_consent'],
    separation_of_duty_required: true,
    intent_id: DRAFT_INTENT,
    ...over,
  });

const publishBody = (over: Partial<PublishPolicyDraftDto> = {}) =>
  plainToInstance(PublishPolicyDraftDto, {
    approved_by_ref: AUTHORITY,
    intent_id: PUBLISH_INTENT,
    ...over,
  });

const DRAFT_ROW = {
  id: DRAFT_ID,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  lawful_bases: ['statutory_duty', 'guardian_consent'],
  separation_of_duty_required: true,
  drafted_by: DRAFTER,
  intent_id: DRAFT_INTENT,
};

interface Options {
  capabilities?: string[];
  draft?: Record<string, unknown> | null;
  /** Digest of a stored draft with the same intent (a replay candidate). */
  priorDraftDigest?: string;
  priorVersion?: Record<string, unknown> | null;
  publishedVersion?: Record<string, unknown> | null;
  latestVersion?: number | null;
}

function harness(options: Options = {}) {
  const granted = new Set(options.capabilities ?? [DRAFT_CAP, PUBLISH_CAP]);
  const storedDraft = options.priorDraftDigest
    ? {
        id: DRAFT_ID,
        organization_id: SCHOOL,
        request_digest: options.priorDraftDigest,
      }
    : (options.draft ?? null);
  const tx = {
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }),
    },
    counseling_policy_drafts: {
      findFirst: jest.fn().mockResolvedValue(storedDraft),
      create: jest.fn(async ({ data }) => ({ id: DRAFT_ID, ...data })),
    },
    counseling_policy_versions: {
      findFirst: jest
        .fn()
        // Call order in publish: prior by intent, then published-by-draft.
        .mockResolvedValueOnce(options.priorVersion ?? null)
        .mockResolvedValue(options.publishedVersion ?? null),
      aggregate: jest.fn().mockResolvedValue({
        _max: {
          version:
            options.latestVersion === undefined ? 1 : options.latestVersion,
        },
      }),
      create: jest.fn(async ({ data }) => ({
        id: VERSION_ID,
        approved_by_ref: data.approved_by_ref,
        ...data,
      })),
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
  const service = new CounselingPolicyService(
    prisma as never,
    audit as never,
    capability as never,
  );
  return { service, tx, audit, capability };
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

describe('counseling policy publication (features/feature-10-counseling.md FR-003, LB-08)', () => {
  it('FR-003: a draft with the draft capability is recorded as DRAFT, not in force, and audited in the same transaction', async () => {
    const h = harness();
    const dto = await h.service.createDraft(drafter, draftBody());
    expect(dto).toEqual({ id: DRAFT_ID, state: 'DRAFT' });
    expect(h.tx.counseling_policy_drafts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organization_id: SCHOOL,
        lawful_bases: ['statutory_duty', 'guardian_consent'],
        separation_of_duty_required: true,
        drafted_by: DRAFTER,
      }),
    });
    expect(h.tx.counseling_policy_versions.create).not.toHaveBeenCalled();
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ scope: 'policy.draft.created' }),
      }),
      { tx: h.tx },
    );
  });

  it('FR-003: a draft without the draft capability is refused 403 and writes nothing (no role label grants it)', async () => {
    const h = harness({ capabilities: [] });
    expect(await codeOf(h.service.createDraft(drafter, draftBody()))).toBe(
      ErrorCode.OPERATION_NOT_PERMITTED,
    );
    expect(h.tx.counseling_policy_drafts.create).not.toHaveBeenCalled();
    expect(h.audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ scope: 'policy_denied' }),
      }),
    );
  });

  it('FR-003: a replayed draft intent with the same content returns the stored draft; no second draft is written', async () => {
    const h = harness({
      draft: null,
      priorDraftDigest: policyDraftDigest(draftBody()),
    });
    const replayed = await h.service.createDraft(drafter, draftBody());
    expect(replayed).toEqual({ id: DRAFT_ID, state: 'DRAFT' });
    expect(h.tx.counseling_policy_drafts.create).not.toHaveBeenCalled();
  });

  it('FR-003: a reused draft intent with different content is COUNSELING.INTENT.CONFLICT', async () => {
    const h = harness({
      priorDraftDigest: policyDraftDigest(draftBody()),
    });
    expect(
      await codeOf(
        h.service.createDraft(
          drafter,
          draftBody({ lawful_bases: ['statutory_duty'] }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_INTENT_CONFLICT);
    expect(h.tx.counseling_policy_drafts.create).not.toHaveBeenCalled();
  });

  it('FR-003: publishing a draft writes the next immutable version with the approval reference, in the same transaction as its audit', async () => {
    const h = harness({ draft: DRAFT_ROW, latestVersion: 2 });
    const dto = await h.service.publishDraft(
      publisher,
      DRAFT_ID,
      publishBody(),
    );
    expect(dto).toEqual(
      expect.objectContaining({
        id: VERSION_ID,
        version: 3,
        lawful_bases: ['statutory_duty', 'guardian_consent'],
        separation_of_duty_required: true,
        approved_by_ref: AUTHORITY,
      }),
    );
    expect(h.tx.counseling_policy_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: 3,
        source_draft_id: DRAFT_ID,
        approved_by_ref: AUTHORITY,
        publish_intent_id: PUBLISH_INTENT,
        published_by: PUBLISHER,
      }),
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ scope: 'policy.published' }),
      }),
      { tx: h.tx },
    );
  });

  it('FR-003: publishing without the publish capability is 404 COUNSELING.POLICY.DRAFT_NOT_FOUND and nothing is published', async () => {
    const h = harness({ draft: DRAFT_ROW, capabilities: [DRAFT_CAP] });
    expect(
      await codeOf(h.service.publishDraft(publisher, DRAFT_ID, publishBody())),
    ).toBe(ErrorCode.COUNSELING_POLICY_DRAFT_NOT_FOUND);
    expect(h.tx.counseling_policy_versions.create).not.toHaveBeenCalled();
  });

  it('FR-003: a second publish of an already published draft under a new intent is 409 COUNSELING.VERSION.CONFLICT', async () => {
    const h = harness({
      draft: DRAFT_ROW,
      publishedVersion: { id: VERSION_ID },
    });
    expect(
      await codeOf(
        h.service.publishDraft(
          publisher,
          DRAFT_ID,
          publishBody({ intent_id: OTHER_INTENT }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_VERSION_CONFLICT);
    expect(h.tx.counseling_policy_versions.create).not.toHaveBeenCalled();
  });

  it('FR-003: replaying a publish intent with the same request returns the version; a different approval is COUNSELING.INTENT.CONFLICT', async () => {
    const storedDigest = policyPublishDigest(DRAFT_ID, publishBody());
    const stored = {
      id: VERSION_ID,
      version: 1,
      lawful_bases: ['statutory_duty', 'guardian_consent'],
      separation_of_duty_required: true,
      approved_by_ref: AUTHORITY,
      source_draft_id: DRAFT_ID,
      publish_digest: storedDigest,
    };
    const replay = harness({ draft: DRAFT_ROW, priorVersion: stored });
    const replayed = await replay.service.publishDraft(
      publisher,
      DRAFT_ID,
      publishBody(),
    );
    expect(replayed.id).toBe(VERSION_ID);
    expect(replay.tx.counseling_policy_versions.create).not.toHaveBeenCalled();

    const other = harness({ draft: DRAFT_ROW, priorVersion: stored });
    expect(
      await codeOf(
        other.service.publishDraft(
          publisher,
          DRAFT_ID,
          publishBody({ approved_by_ref: 'COUNSEL-DECISION-OTHER' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_INTENT_CONFLICT);
  });

  it('FR-003: with no published version the lawful-basis lookup finds no policy, so disclosure stays refused POLICY.ABSENT', async () => {
    const prisma = {
      counseling_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    expect(await activePolicy(prisma as never, TENANT, SCHOOL)).toBeNull();
  });

  it('FR-003: the draft and publish DTOs refuse a missing approval, an empty basis list and a malformed basis code', () => {
    expect(
      validateSync(publishBody({ approved_by_ref: '' as never })),
    ).not.toHaveLength(0);
    expect(
      validateSync(draftBody({ lawful_bases: [] as never })),
    ).not.toHaveLength(0);
    expect(
      validateSync(draftBody({ lawful_bases: ['Statutory Duty'] })),
    ).not.toHaveLength(0);
    expect(validateSync(draftBody())).toHaveLength(0);
  });

  it('FR-003: the draft and publish routes are guarded by the idempotency key', () => {
    const guards = (name: keyof CounselingPolicyController) =>
      Reflect.getMetadata(
        '__guards__',
        CounselingPolicyController.prototype[name],
      ) as unknown[];
    expect(guards('createDraft')).toContain(CounselingIdempotencyGuard);
    expect(guards('publishDraft')).toContain(CounselingIdempotencyGuard);
  });
});
