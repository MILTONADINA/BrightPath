import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  TrialClock,
  TrialDatabasePort,
} from '../tenancy-lifecycle/trial-lifecycle.port';
import * as store from './commercial-policy-store.helper';
import {
  authorityRequired,
  type CommercialPolicyAuthority,
  type CommercialPolicyFamily,
} from './commercial-policy.port';

export interface DraftInput {
  tenant_id: string | null;
  intent_id: string;
  reason: string;
  effective_from?: string;
  valid_to?: string;
  terms: Record<string, unknown>;
}

const MAX_PAGE = 100;

const notFound = () =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Draft not found');
const reusedIntent = () =>
  new DomainException(
    ErrorCode.LIFECYCLE_INTENT_CONFLICT,
    'This intent was already used for a different request',
  );

/** INV-AUTHZ-564: draft by one person, publish by another, new rows only. */
export class CommercialPolicyService {
  constructor(
    private readonly db: TrialDatabasePort,
    private readonly authority: CommercialPolicyAuthority,
    private readonly clock: TrialClock = { now: () => new Date() },
  ) {}

  async draft(
    actorId: string,
    family: CommercialPolicyFamily,
    input: DraftInput,
  ) {
    await this.authority.assert(actorId, family, 'draft');
    const content = {
      family,
      tenant_id: input.tenant_id,
      terms: input.terms,
      effective_from: input.effective_from ?? null,
      valid_to: input.valid_to ?? null,
      reason: input.reason,
      drafted_by: actorId,
      intent_id: input.intent_id,
    };
    const digest = createHash('sha256')
      .update(JSON.stringify(content))
      .digest('hex');
    const created = await store.insertDraft(
      this.db,
      { ...content, request_digest: digest },
      this.clock.now(),
    );
    if (created) return view(created);
    const replay = await store.findDraft(this.db, family, input.tenant_id, {
      intentId: input.intent_id,
    });
    if (replay?.request_digest !== digest) throw reusedIntent();
    return view(replay);
  }

  async publish(
    actorId: string,
    family: CommercialPolicyFamily,
    draftId: string,
    input: { tenant_id: string | null; intent_id: string },
  ) {
    await this.authority.assert(actorId, family, 'publish');
    return this.db.transaction(async (tx) => {
      await store.lockScope(tx, family, input.tenant_id);
      const draft = await store.findDraft(tx, family, input.tenant_id, {
        id: draftId,
      });
      if (!draft) throw notFound();
      if (draft.drafted_by === actorId)
        throw authorityRequired('self_publication');
      const done = await store.findPublication(tx, draft);
      if (done) {
        if (done.intent_id !== input.intent_id || done.published_by !== actorId)
          throw reusedIntent();
        return published(done);
      }
      const now = this.clock.now();
      const drafted = draft.effective_from
        ? new Date(draft.effective_from)
        : now;
      // Never in force before publication.
      const from = drafted > now ? drafted : now;
      if (draft.valid_to && new Date(draft.valid_to) <= from)
        throw new DomainException(
          ErrorCode.VALIDATION_FAILED,
          'The drafted window ends before the version could take effect',
        );
      const policyId = await store.insertVersion(tx, draft, actorId, now, from);
      await store.recordPublication(
        tx,
        draft,
        { publisherId: actorId, intentId: input.intent_id, policyId },
        now,
      );
      const row = await store.findPublication(tx, draft);
      return published(row!);
    });
  }

  async list(
    actorId: string,
    family: CommercialPolicyFamily,
    query: { tenant_id: string | null; limit?: number; cursor?: string },
  ) {
    await this.authority.assert(actorId, family, 'read');
    const limit = Math.min(query.limit ?? 20, MAX_PAGE);
    const rows = await store.pageDrafts(
      this.db,
      family,
      query.tenant_id,
      limit + 1,
      query.cursor ?? null,
    );
    const data = rows.slice(0, limit).map((row) => ({
      ...view(row),
      published_at: row.published_at,
    }));
    const hasMore = rows.length > limit;
    return {
      data,
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore ? data[data.length - 1].id : null,
      },
    };
  }
}

function view(row: store.DraftRow) {
  return {
    id: row.id,
    family: row.family,
    tenant_id: row.tenant_id,
    terms: row.terms,
    effective_from: row.effective_from,
    valid_to: row.valid_to,
    reason: row.reason,
    drafted_by: row.drafted_by,
    created_at: row.created_at,
  };
}

function published(row: store.PublicationRow) {
  return {
    draft_id: row.draft_id,
    policy_id: row.policy_id,
    version: row.version,
    in_force_from: row.in_force_from,
    published_by: row.published_by,
  };
}
