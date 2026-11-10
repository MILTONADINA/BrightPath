import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { offerReleasedSeat } from '../academic/tertiary-registration.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { OfferReleasedSeatDto } from './dto/tertiary-waitlist.dto';
import {
  TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import { TertiaryWaitlistNotifier } from './university-waitlist-notifier';
import {
  requireRelease,
  requireWaitlistScope,
  waitlistEligibility,
  waitlistPolicy,
  writeWaitlistOffer,
} from './university-waitlist.helper';

export interface WaitlistOfferResult {
  status: 'offered' | 'notification_pending' | 'replayed' | 'none';
  offering_id: string;
  release_id: string;
  student_id?: string;
  expires_at?: string;
  remaining_positions: number;
  enrolled: false;
}

type Created = { studentId: string; expiresAt: Date };

/**
 * UniversityWaitlistOfferService — FR-015 / BP-BLUEPRINT-0509-001.
 * A released seat (a drop, withdraw or swap transition of this offering) yields at
 * most one time-bound offer to the first eligible position. The unique release id
 * makes two workers converge on one offer. The offer commits as
 * notification_pending; the learner is notified only after commit, so a failed
 * notification leaves the offer pending and every other position in place.
 * Nobody is enrolled or reserved.
 */
@Injectable()
export class UniversityWaitlistOfferService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
    private readonly notifier: TertiaryWaitlistNotifier,
  ) {}

  async offer(
    context: UniversityAuthorizationContext,
    dto: OfferReleasedSeatDto,
  ): Promise<WaitlistOfferResult> {
    const created: Created[] = [];
    const base = await this.committed(context, dto, created);
    if (created.length === 0) return base;
    const [{ studentId, expiresAt }] = created;
    const delivered = await this.notifier.notify({
      offeringId: dto.offering_id,
      studentId,
      expiresAt: expiresAt.toISOString(),
    });
    if (!delivered) return base;
    await this.prisma.tertiary_waitlist_offers.updateMany({
      where: {
        tenant_id: context.tenantId,
        organization_id: dto.organization_id,
        release_id: dto.release_id,
        status: 'notification_pending',
      },
      data: { status: 'offered' },
    });
    return { ...base, status: 'offered' };
  }

  private async committed(
    context: UniversityAuthorizationContext,
    dto: OfferReleasedSeatDto,
    created: Created[],
  ): Promise<WaitlistOfferResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.offerIn(tx, context, dto, created),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'WAITLIST_OFFER_CHANGED_CONCURRENTLY',
          message: 'The waitlist changed concurrently; retry to see the offer',
        });
      }
      throw error;
    }
  }

  private async offerIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: OfferReleasedSeatDto,
    created: Created[],
  ): Promise<WaitlistOfferResult> {
    created.length = 0;
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: dto.organization_id,
    };
    requireWaitlistScope(context, dto.organization_id);
    await requireTertiaryCapability(
      this.grants,
      context,
      'TERTIARY_WAITLIST_MANAGE',
      dto.organization_id,
      'WAITLIST_MANAGE_AUTHORITY_REFUSED',
    );
    const policy = await waitlistPolicy(tx, leaf, dto.offering_id, new Date());
    await requireRelease(tx, leaf, dto);
    const [positions, offers] = await Promise.all([
      tx.tertiary_waitlist_positions.findMany({
        where: { ...leaf, offering_id: dto.offering_id },
        orderBy: { rank: 'asc' },
      }),
      tx.tertiary_waitlist_offers.findMany({
        where: { ...leaf, offering_id: dto.offering_id },
      }),
    ]);
    const eligibility = await waitlistEligibility(
      tx,
      leaf,
      dto.offering_id,
      policy.programmeKey,
      positions,
    );
    const expiresAt = new Date(
      Date.now() + policy.offerExpiryHours * 3_600_000,
    );
    const verdict = offerReleasedSeat({
      releaseId: dto.release_id,
      offeringId: dto.offering_id,
      positions: positions.map((p) => ({
        learnerId: p.student_id,
        rank: p.rank,
        eligible: eligibility.get(p.student_id) === true,
      })),
      existingOffers: offers.map((o) => ({
        releaseId: o.release_id,
        offeringId: o.offering_id,
        learnerId: o.student_id,
        status: o.status as 'offered' | 'notification_pending',
        expiresAt: o.expires_at.toISOString(),
      })),
      expiresAt: expiresAt.toISOString(),
      // Notification happens after commit, so the offer is stored as pending.
      notificationOk: false,
    });
    const result = (
      status: WaitlistOfferResult['status'],
      studentId?: string,
      expires?: string,
    ): WaitlistOfferResult => ({
      status,
      offering_id: dto.offering_id,
      release_id: dto.release_id,
      student_id: studentId,
      expires_at: expires,
      remaining_positions: verdict.remainingLearners.length,
      enrolled: false,
    });
    if (verdict.replayed && verdict.offer) {
      return result(
        'replayed',
        verdict.offer.learnerId,
        verdict.offer.expiresAt,
      );
    }
    if (!verdict.offer) return result('none');
    await writeWaitlistOffer(tx, context, dto, {
      studentId: verdict.offer.learnerId,
      status: verdict.offer.status,
      expiresAt,
      remaining: verdict.remainingLearners.length,
    });
    created.push({ studentId: verdict.offer.learnerId, expiresAt });
    return result(
      verdict.offer.status,
      verdict.offer.learnerId,
      verdict.offer.expiresAt,
    );
  }
}
