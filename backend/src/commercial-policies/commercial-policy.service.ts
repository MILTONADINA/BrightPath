import { createHash } from 'node:crypto';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  TrialClock,
  TrialDatabasePort,
} from '../tenancy-lifecycle/trial-lifecycle.port';
import * as store from './commercial-policy-store.helper';
import { draftView, publicationView } from './commercial-policy-view.helper';
import {
  authorityRequired,
  type CommercialPolicyAuthority,
} from './commercial-policy.port';

export interface DraftInput extends store.CancellationTerms {
  intent_id: string;
  reason: string;
  effective_from?: string;
  valid_to?: string;
}

interface PageQuery {
  limit?: number;
  cursor?: string;
}

const MAX_PAGE = 100;

const notFound = (what: string) =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, `${what} not found`);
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

  async tenants(actorId: string, query: PageQuery) {
    await this.authority.assert(actorId, 'read');
    const limit = Math.min(query.limit ?? MAX_PAGE, MAX_PAGE);
    const rows = await store.pageTenants(
      this.db,
      limit + 1,
      query.cursor ?? null,
    );
    return page(rows, limit);
  }

  async draft(
    actorId: string,
    tenantId: string,
    input: DraftInput,
    request?: Request,
  ) {
    await this.authority.assert(actorId, 'draft', request);
    await this.requireTenant(tenantId);
    const content = {
      tenant_id: tenantId,
      notice_period_days: input.notice_period_days,
      appeal_period_days: input.appeal_period_days,
      reactivation_window_days: input.reactivation_window_days,
      retained_paths: input.retained_paths,
      source_ref: input.source_ref,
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
    if (created) return draftView(created);
    const replay = await store.findDraftByIntent(
      this.db,
      tenantId,
      input.intent_id,
    );
    if (replay?.request_digest !== digest) throw reusedIntent();
    return draftView(replay);
  }

  async publish(
    actorId: string,
    draftId: string,
    intentId: string,
    request?: Request,
  ) {
    await this.authority.assert(actorId, 'publish', request);
    return this.db.transaction(async (tx) => {
      const draft = await store.findDraftById(tx, draftId);
      if (!draft) throw notFound('Draft');
      await store.lockTenant(tx, draft.tenant_id);
      if (draft.drafted_by === actorId)
        throw authorityRequired('self_publication');
      const done = await store.findPublication(tx, draft);
      if (done) {
        if (done.intent_id !== intentId || done.published_by !== actorId)
          throw reusedIntent();
        return publicationView(done);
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
        { publisherId: actorId, intentId, policyId },
        now,
      );
      const row = await store.findPublication(tx, draft);
      return publicationView(row!);
    });
  }

  async list(actorId: string, tenantId: string, query: PageQuery) {
    await this.authority.assert(actorId, 'read');
    await this.requireTenant(tenantId);
    const limit = Math.min(query.limit ?? 20, MAX_PAGE);
    const rows = await store.pageDrafts(
      this.db,
      tenantId,
      limit + 1,
      query.cursor ?? null,
    );
    return page(
      rows.map((row) => ({
        ...draftView(row),
        published_at: row.published_at,
      })),
      limit,
    );
  }

  private async requireTenant(tenantId: string): Promise<void> {
    if (!(await store.tenantExists(this.db, tenantId)))
      throw notFound('Tenant');
  }
}

function page<T extends { id: string }>(rows: T[], limit: number) {
  const data = rows.slice(0, limit);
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
