import { Injectable } from '@nestjs/common';
import type { country_evidence_records, Prisma } from '@prisma/client';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { DomainException, ErrorCode } from '../common/errors';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import { evidenceDigest, evidenceRef } from './country-evidence-refs.helper';
import {
  assertStillPublisher,
  releasedWhenRefused,
} from './country-profiles-publisher.helper';
import type {
  CountryEvidenceDraftDto,
  CountryEvidenceQueryDto,
  CountryEvidenceVerifyDto,
} from './dto/country-evidence.dto';

export interface EvidenceActor {
  userId: string;
  sessionId: string | null;
}

const view = (row: country_evidence_records, actorId: string) => ({
  id: row.id,
  record_title: row.record_title,
  record_source: row.record_source,
  source_date: row.source_date.toISOString().slice(0, 10),
  content_digest: row.content_digest,
  ref: evidenceRef(row.id, row.content_digest),
  verified: row.verified_by !== null,
  drafted_by_me: row.drafted_by === actorId,
});

const intentConflict = () =>
  new DomainException(
    ErrorCode.COUNTRY_PROFILE_INTENT_CONFLICT,
    'This request id was already used for a different change.',
  );

/**
 * Feature 11 (b0101): platform evidence records. The route guard admits the
 * platform publish duty; each write reads it and the second factor again once
 * its lock is held.
 */
@Injectable()
export class CountryEvidenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sources: AuthoritySourceResolver,
  ) {}

  /** Newest first, keyset on the last record of the previous page. */
  async list(actorId: string, query: CountryEvidenceQueryDto) {
    const limit = query.limit ?? 25;
    const rows = await this.prisma.country_evidence_records.findMany({
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...(query.after ? { cursor: { id: query.after }, skip: 1 } : {}),
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      items: page.map((row) => view(row, actorId)),
      next_cursor:
        rows.length > limit ? (page[page.length - 1]?.id ?? null) : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  draft(actor: EvidenceActor, dto: CountryEvidenceDraftDto) {
    const content = {
      record_title: dto.record_title,
      record_source: dto.record_source,
      source_date: dto.source_date,
    };
    const digest = evidenceDigest(content);
    const intentDigest = `${actor.userId}:${digest}`;
    return this.locked(actor, ['draft', dto.intent_id], async (tx) => {
      const prior = await tx.country_evidence_records.findUnique({
        where: { intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.intent_digest !== intentDigest) throw intentConflict();
        return view(prior, actor.userId);
      }
      const row = await tx.country_evidence_records.create({
        data: {
          ...content,
          source_date: new Date(`${dto.source_date}T00:00:00.000Z`),
          content_digest: digest,
          intent_id: dto.intent_id,
          intent_digest: intentDigest,
          drafted_by: actor.userId,
        },
      });
      return view(row, actor.userId);
    });
  }

  verify(actor: EvidenceActor, id: string, dto: CountryEvidenceVerifyDto) {
    const intentDigest = `${actor.userId}:${id}:${dto.content_digest}`;
    return this.locked(actor, ['record', id], async (tx) => {
      const reused = await tx.country_evidence_records.findUnique({
        where: { verify_intent_id: dto.intent_id },
      });
      if (reused) {
        if (reused.verify_intent_digest !== intentDigest) {
          throw intentConflict();
        }
        return view(reused, actor.userId);
      }
      const row = await tx.country_evidence_records.findUnique({
        where: { id },
      });
      if (!row) {
        throw new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Evidence record not found',
        );
      }
      if (row.drafted_by === actor.userId) {
        throw new DomainException(
          ErrorCode.SECURITY_VERSION_SELF_APPROVAL,
          'A person who drafted this cannot verify it',
        );
      }
      if (
        row.content_digest !== dto.content_digest ||
        row.verified_by !== null
      ) {
        throw new DomainException(
          ErrorCode.COUNTRY_PROFILE_STALE_BASE,
          'Someone changed this; review.',
        );
      }
      const verified = await tx.country_evidence_records.update({
        where: { id },
        data: {
          verified_by: actor.userId,
          verified_at: new Date(),
          verify_intent_id: dto.intent_id,
          verify_intent_digest: intentDigest,
        },
      });
      return view(verified, actor.userId);
    });
  }

  /** Every refusal precedes the commit, so it frees the Idempotency-Key. */
  private locked<T>(
    actor: EvidenceActor,
    key: [string, string],
    write: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return releasedWhenRefused(() =>
      withNaturalKeyLock(
        this.prisma,
        'country_evidence_record',
        key,
        async (tx) => {
          await assertStillPublisher(
            this.sources,
            tx,
            actor.userId,
            actor.sessionId,
          );
          return write(tx);
        },
      ),
    );
  }
}
