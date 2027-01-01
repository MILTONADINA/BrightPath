import { applicantIdentity } from './applicant-identity.helper';
import { ForbiddenException } from '@nestjs/common';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAdmissionOfferView } from './dto/tertiary-admission-read.dto';
import {
  OFFER_DECISION_SELECT,
  OFFER_HISTORY_MAX,
  loadQueueCase,
  offerExpired,
  offerVersionView,
} from './tertiary-admission-read.helper';
import { tertiaryClock } from './tertiary-db.helper';
import {
  scopeWhere,
  tertiaryNotFound,
  type TertiaryCtx,
} from './tertiary-scope.helper';

/** Body of TertiaryAdmissionReadService.caseOffer after scope resolution. */
export async function readCaseOffer(
  prisma: PrismaService,
  ctx: TertiaryCtx,
  caseId: string,
): Promise<TertiaryAdmissionOfferView> {
  const admissionCase = await loadQueueCase(prisma, ctx, caseId);
  if ((await applicantIdentity(prisma, ctx, admissionCase)) === 'self')
    throw new ForbiddenException();
  const [decisionsDesc, responsesDesc, timezone] = await Promise.all([
    prisma.tertiary_admission_decisions.findMany({
      where: { ...scopeWhere(ctx), case_id: caseId, outcome: 'OFFER' },
      select: OFFER_DECISION_SELECT,
      orderBy: [{ base_version: 'desc' }, { id: 'desc' }],
      take: OFFER_HISTORY_MAX,
    }),
    prisma.tertiary_offer_responses.findMany({
      where: { ...scopeWhere(ctx), case_id: caseId },
      select: { id: true, decision_id: true, response: true, created_at: true },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: OFFER_HISTORY_MAX,
    }),
    resolveTenantTimezone(prisma, ctx.tenantId),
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
