import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import {
  isUniqueViolation,
  lifecycleRequestDigest,
} from '../../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import { readClaimReplay, recordClaimTransition } from './claim-event.helper';
import { isReservedSlug } from './slug-reserved-words.catalogue';
import { transitionSlugClaimInTx } from './slug-claim-transition.helper';
import {
  assertSlugNotHeldElsewhere,
  expireStaleSlugReservations,
  lockClaimKey,
  projectSlugClaim,
  readOwnSlugClaim,
  slugConflict,
  SLUG_RESERVATION_TTL_MS,
} from './slug-claim.helper';
import type {
  TenancyLifecycleReserveSlugDto,
  TenancyLifecycleSlugClaimResponseDto,
  TenancyLifecycleSlugTransitionDto,
} from './dto/slug-claim.dto';

type Tx = Prisma.TransactionClient;
type Transition = 'confirm' | 'release';

/**
 * BP-TENANT-SLUG-CLAIM-001 (feature 36 FR-024). The namespace is arbitrated by
 * the database (partial unique index on live slugs), never by find-then-suffix.
 * Every contender serializes on the slug key; identical concurrent claims bind
 * one owner; a lost response is recovered by replaying the same `intent_id`;
 * expiry is reconciled onto the same claim row. A claim is a namespace fact
 * only: no session, membership, role, tenant or school authority is touched.
 */
@Injectable()
export class SlugClaimService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, cursor?: string) {
    const rows = await this.prisma.tenant_slug_claims.findMany({
      where: {
        tenant_id: tenantId,
        ...(cursor ? { id: { gt: cursor } } : {}),
        OR: [
          { state: 'confirmed' },
          { state: 'reserved', expires_at: { gt: new Date() } },
        ],
      },
      orderBy: { id: 'asc' },
      take: 21, // 20 claims and one lookahead, never silently truncate.
    });
    return {
      pagination: 'LIVE_KEYSET' as const,
      items: rows.slice(0, 20).map(projectSlugClaim),
      next_cursor: rows.length > 20 ? rows[19].id : null,
    };
  }

  reserve(
    tenantId: string,
    actorUserId: string,
    dto: TenancyLifecycleReserveSlugDto,
    now = new Date(),
  ): Promise<TenancyLifecycleSlugClaimResponseDto> {
    // Reserved words answer exactly like a held slug (no oracle, no DB read).
    if (isReservedSlug(dto.slug)) return Promise.reject(slugConflict());
    return withNaturalKeyLock(
      this.prisma,
      'tenant-claim-intent',
      [tenantId, dto.intent_id],
      (tx) => this.reserveInTx(tx, tenantId, actorUserId, dto, now),
    ).catch((error: unknown) => {
      if (isUniqueViolation(error)) throw slugConflict();
      throw error;
    });
  }

  /** Reserve inside an existing transaction (platform-assigned slug at tenant create). */
  async reserveInTx(
    tx: Tx,
    tenantId: string,
    actorUserId: string,
    dto: TenancyLifecycleReserveSlugDto,
    now: Date,
  ): Promise<TenancyLifecycleSlugClaimResponseDto> {
    if (isReservedSlug(dto.slug)) throw slugConflict();
    const digest = lifecycleRequestDigest('TENANT_SLUG_RESERVE', {
      tenant_id: tenantId,
      slug: dto.slug,
    });
    await lockClaimKey(tx, 'tenant-slug', [dto.slug]);
    await expireStaleSlugReservations(tx, dto.slug, now);
    const replay = await readClaimReplay(tx, tenantId, dto.intent_id, digest);
    if (replay) {
      return projectSlugClaim(
        await readOwnSlugClaim(tx, tenantId, replay.claim_id),
      );
    }
    const live = await tx.tenant_slug_claims.findFirst({
      where: { slug: dto.slug, state: { in: ['reserved', 'confirmed'] } },
      select: { id: true },
    });
    if (live) throw slugConflict();
    await assertSlugNotHeldElsewhere(tx, tenantId, dto.slug);
    const row = await tx.tenant_slug_claims.create({
      data: {
        tenant_id: tenantId,
        slug: dto.slug,
        state: 'reserved',
        expires_at: new Date(now.getTime() + SLUG_RESERVATION_TTL_MS),
        claimed_by: actorUserId,
        version: 1,
      },
    });
    await recordClaimTransition(tx, {
      tenantId,
      actorUserId,
      kind: 'slug',
      claimId: row.id,
      transition: 'reserve',
      intentId: dto.intent_id,
      digest,
    });
    return projectSlugClaim(row);
  }

  confirm(
    tenantId: string,
    claimId: string,
    actorUserId: string,
    dto: TenancyLifecycleSlugTransitionDto,
    now = new Date(),
  ): Promise<TenancyLifecycleSlugClaimResponseDto> {
    return withNaturalKeyLock(
      this.prisma,
      'tenant-claim-intent',
      [tenantId, dto.intent_id],
      (tx) =>
        this.transitionInTx(
          tx,
          'confirm',
          tenantId,
          claimId,
          actorUserId,
          dto,
          now,
        ),
    );
  }

  release(
    tenantId: string,
    claimId: string,
    actorUserId: string,
    dto: TenancyLifecycleSlugTransitionDto,
    now = new Date(),
  ): Promise<TenancyLifecycleSlugClaimResponseDto> {
    return withNaturalKeyLock(
      this.prisma,
      'tenant-claim-intent',
      [tenantId, dto.intent_id],
      (tx) =>
        this.transitionInTx(
          tx,
          'release',
          tenantId,
          claimId,
          actorUserId,
          dto,
          now,
        ),
    );
  }

  async transitionInTx(
    tx: Tx,
    transition: Transition,
    tenantId: string,
    claimId: string,
    actorUserId: string,
    dto: TenancyLifecycleSlugTransitionDto,
    now: Date,
  ): Promise<TenancyLifecycleSlugClaimResponseDto> {
    return transitionSlugClaimInTx(
      tx,
      transition,
      tenantId,
      claimId,
      actorUserId,
      dto,
      now,
    );
  }
}
