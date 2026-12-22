/**
 * Feature 55 GR-01..GR-04: the versioned, append-only, two-person record
 * lifecycle. The item services check who may act (the authority ports) before
 * they call in here; this service owns versions, replay and the two-person rule.
 */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { isDuplicate, refusal } from './governed.errors';
import {
  DraftCommand,
  GovernedPage,
  GovernedView,
  Projection,
  PublishCommand,
  governedView,
  requestDigest,
} from './governed-records.helper';
import {
  DraftRow,
  GovernedScope,
  governedStore,
  inForceUnder,
} from './governed.stores';

export type { GovernedPage, GovernedView } from './governed-records.helper';

@Injectable()
export class GovernedRecords {
  constructor(private readonly prisma: PrismaService) {}

  async draft(command: DraftCommand): Promise<GovernedView> {
    const { scope, family, recordKey, content, actorId, intentId } = command;
    const request = requestDigest([family, recordKey, content, actorId]);
    const store = governedStore(this.prisma, scope);
    const prior = await store.byIntent(intentId);
    if (prior) {
      if (prior.request_digest !== request)
        throw refusal('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
      return governedView(prior);
    }
    const latest = await store.latest(family, recordKey);
    try {
      return governedView(
        await store.createDraft({
          family,
          record_key: recordKey,
          version: (latest?.version ?? 0) + 1,
          content,
          drafted_by: actorId,
          intent_id: intentId,
          request_digest: request,
        }),
      );
    } catch (error) {
      if (isDuplicate(error)) throw refusal('GOVERNED_VERSION_CONFLICT');
      throw error;
    }
  }

  async publish(
    command: PublishCommand,
    project?: Projection,
  ): Promise<GovernedView> {
    const { scope, family, draftId, actorId, intentId } = command;
    const request = requestDigest([family, draftId, actorId]);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const store = governedStore(tx, scope);
        const draft = await store.byId(family, draftId);
        if (!draft) throw refusal('GOVERNED_RECORD_NOT_FOUND');
        const replay = await store.publicationByIntent(intentId);
        if (replay) {
          if (replay.request_digest !== request)
            throw refusal('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
          return governedView(draft);
        }
        if (draft.drafted_by === actorId)
          throw refusal('GOVERNED_SELF_APPROVAL_REFUSED');
        if (draft.publication) throw refusal('GOVERNED_ALREADY_PUBLISHED');
        const now = new Date();
        const current = await store.latestPublished(
          family,
          draft.record_key,
          now,
        );
        if (current && current.version >= draft.version)
          throw refusal('GOVERNED_VERSION_STALE');
        await project?.(tx, draft);
        const publication = await store.createPublication({
          draft_id: draft.id,
          drafted_by: draft.drafted_by,
          published_by: actorId,
          published_at: now,
          intent_id: intentId,
          request_digest: request,
        });
        return governedView({ ...draft, publication });
      });
    } catch (error) {
      if (isDuplicate(error)) throw refusal('GOVERNED_VERSION_CONFLICT');
      throw error;
    }
  }

  async list(
    scope: GovernedScope,
    family: string,
    query: { limit?: number; after?: string },
  ): Promise<GovernedPage> {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await governedStore(this.prisma, scope).page(
      family,
      limit + 1,
      query.after,
    );
    const items = rows.slice(0, limit).map(governedView);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  /** GR-04: the published version of one key at `now`, or null. */
  inForce(
    scope: GovernedScope,
    family: string,
    recordKey: string,
    now: Date = new Date(),
  ): Promise<DraftRow | null> {
    const store = governedStore(this.prisma, scope);
    return store.latestPublished(family, recordKey, now);
  }

  /** GR-04 for every key that starts with `prefix`. */
  inForceUnder(
    scope: GovernedScope,
    family: string,
    prefix: string,
    now: Date = new Date(),
  ): Promise<DraftRow[]> {
    return inForceUnder(this.prisma, scope, family, prefix, now);
  }
}
