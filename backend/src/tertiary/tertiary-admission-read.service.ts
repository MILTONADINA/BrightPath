import { Injectable } from '@nestjs/common';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryAdmissionCaseListQueryDto,
  TertiaryAdmissionCasePageView,
  TertiaryAdmissionIdentifierReadView, TertiaryAdmissionOfferView, TertiaryCaseWaitlistView,
  TertiaryWaitlistPositionListQueryDto,
  TertiaryWaitlistPositionPageView,
} from './dto/tertiary-admission-read.dto';
import {
  CASE_WAITLIST_MAX,
  OFFER_DECISION_SELECT,
  OFFER_HISTORY_MAX,
  OFFERING_FACET_MAX,
  QUEUE_CASE_SELECT,
  WAITLIST_POSITION_SELECT,
  caseQueueItem,
  caseQueueWhere,
  loadQueueCase,
  offerExpired,
  offerVersionView,
  readAdmissionIdentifier,
  withWaitlistOffers,
} from './tertiary-admission-read.helper';
import { keysetPage, pageSize, tertiaryClock } from './tertiary-db.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';

/**
 * Staff reads of the admissions lane (FR-002, FR-003, FR-006, FR-007): the
 * admissions queue, offer detail with response history and expiry, waitlist
 * positions and the read-only admission number. Every query carries tenant,
 * school leaf and resource predicates (Prisma bypasses RLS); every list is
 * keyset-paginated or explicitly bounded. Nothing here writes.
 */
@Injectable()
export class TertiaryAdmissionReadService {
  constructor(private readonly prisma: PrismaService) {}

  async listCases(
    actor: TertiaryActor,
    query: TertiaryAdmissionCaseListQueryDto,
  ): Promise<TertiaryAdmissionCasePageView> {
    const ctx = await resolveTertiaryCtx(this.prisma, actor, query.organization_id);
    const page = await keysetPage(
      (p) =>
        this.prisma.tertiary_admission_cases.findMany({
          where: caseQueueWhere(ctx, query),
          select: QUEUE_CASE_SELECT,
          ...p,
          take: p.take,
        }),
      query.limit,
      query.after,
    );
    const ids = page.data.map((row) => row.id);
    const [offerings, enrolments] = await Promise.all([
      this.prisma.tertiary_programme_offerings.findMany({
        where: scopeWhere(ctx),
        select: { id: true, programme_ref: true, title: true },
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
        take: OFFERING_FACET_MAX,
      }),
      ids.length === 0
        ? Promise.resolve([])
        : this.prisma.tertiary_enrolments.findMany({
            where: { ...scopeWhere(ctx), case_id: { in: ids } },
            select: { id: true, case_id: true },
            take: ids.length,
          }),
    ]);
    const offeringById = new Map(offerings.map((o) => [o.id, o]));
    const enrolmentByCase = new Map(enrolments.map((e) => [e.case_id, e.id]));
    return {
      data: page.data.map((row) =>
        caseQueueItem(
          row,
          ctx.actorId,
          offeringById.get(row.offering_id),
          enrolmentByCase.get(row.id),
        ),
      ),
      next_cursor: page.next_cursor,
      offerings,
    };
  }

  /** Latest offer of a case, every offer version and the bounded response history. */
  async caseOffer(
    actor: TertiaryActor,
    caseId: string,
    organizationId: string,
  ): Promise<TertiaryAdmissionOfferView> {
    const ctx = await resolveTertiaryCtx(this.prisma, actor, organizationId);
    const admissionCase = await loadQueueCase(this.prisma, ctx, caseId);
    const [decisionsDesc, responsesDesc, timezone] = await Promise.all([
      this.prisma.tertiary_admission_decisions.findMany({
        where: { ...scopeWhere(ctx), case_id: caseId, outcome: 'OFFER' },
        select: OFFER_DECISION_SELECT,
        orderBy: [{ base_version: 'desc' }, { id: 'desc' }],
        take: OFFER_HISTORY_MAX,
      }),
      this.prisma.tertiary_offer_responses.findMany({
        where: { ...scopeWhere(ctx), case_id: caseId },
        select: { id: true, decision_id: true, response: true, created_at: true },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: OFFER_HISTORY_MAX,
      }),
      resolveTenantTimezone(this.prisma, ctx.tenantId),
    ]);
    const latest = decisionsDesc[0];
    if (!latest) throw tertiaryNotFound('Offer');
    const now = tertiaryClock.now();
    return {
      case_id: admissionCase.id,
      case_status: admissionCase.status,
      current: offerVersionView(latest),
      expired: offerExpired(latest.offer_expires_at, now),
      school_timezone: timezone,
      server_now: now.toISOString(),
      versions: [...decisionsDesc].reverse().map(offerVersionView),
      responses: [...responsesDesc].reverse().map((row) => ({
        id: row.id,
        decision_id: row.decision_id,
        response: row.response,
        responded_at: row.created_at.toISOString(),
      })),
    };
  }

  /** Waitlist of one offering in priority order (staff only; keyset on rank). */
  async offeringWaitlist(
    actor: TertiaryActor,
    offeringId: string,
    query: TertiaryWaitlistPositionListQueryDto,
  ): Promise<TertiaryWaitlistPositionPageView> {
    const ctx = await resolveTertiaryCtx(this.prisma, actor, query.organization_id);
    const size = pageSize(query.limit);
    const rows = await this.prisma.tertiary_admission_waitlist_positions.findMany({
      where: {
        ...scopeWhere(ctx),
        offering_id: offeringId,
        ...(query.after_rank !== undefined
          ? { priority_rank: { gt: query.after_rank } }
          : {}),
      },
      select: WAITLIST_POSITION_SELECT,
      orderBy: [{ priority_rank: 'asc' }],
      take: size + 1,
    });
    const data = rows.slice(0, size);
    const last = data[data.length - 1];
    return {
      data: await withWaitlistOffers(this.prisma, ctx, data),
      next_rank: rows.length > size && last ? last.priority_rank : null,
      server_now: tertiaryClock.now().toISOString(),
    };
  }

  /** Waitlist positions of one case (staff only; bounded). */
  async caseWaitlist(
    actor: TertiaryActor,
    caseId: string,
    organizationId: string,
  ): Promise<TertiaryCaseWaitlistView> {
    const ctx = await resolveTertiaryCtx(this.prisma, actor, organizationId);
    await loadQueueCase(this.prisma, ctx, caseId);
    const [rows, timezone] = await Promise.all([
      this.prisma.tertiary_admission_waitlist_positions.findMany({
        where: { ...scopeWhere(ctx), case_id: caseId },
        select: WAITLIST_POSITION_SELECT,
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: CASE_WAITLIST_MAX,
      }),
      resolveTenantTimezone(this.prisma, ctx.tenantId),
    ]);
    return {
      case_id: caseId,
      positions: await withWaitlistOffers(this.prisma, ctx, rows),
      school_timezone: timezone,
      server_now: tertiaryClock.now().toISOString(),
    };
  }

  /** The admission number of an enrolment, read-only; null until allocated. */
  async admissionIdentifier(
    actor: TertiaryActor,
    enrolmentId: string,
    organizationId: string,
  ): Promise<TertiaryAdmissionIdentifierReadView> {
    const ctx = await resolveTertiaryCtx(this.prisma, actor, organizationId);
    return readAdmissionIdentifier(this.prisma, ctx, enrolmentId);
  }
}
