import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { explainableFactors } from '../common/graph-alumni-directory-mentorship-policy-helper';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import {
  alumniDmAudit,
  leafWhere,
  replayOrCreate,
} from './alumni-dm-write.helper';
import type { AlumniMentorshipProposalCreateDto } from './dto/alumni-mentorship.dto';

const MAX_PAGE = 100;

/** Review queue, oldest first, keyset by (created_at, id), <= 100 rows. */
export async function listMentorshipProposals(
  prisma: PrismaService,
  scope: AlumniDmScope,
  limit = 25,
  after?: string,
) {
  const take = Math.min(Math.max(limit, 1), MAX_PAGE);
  const cursor = after
    ? await prisma.mentorship_proposals.findFirst({
        where: { ...leafWhere(scope), id: after },
        select: { id: true, created_at: true },
      })
    : null;
  // A participant never sees their own proposal in the review queue.
  const [ownOffers, ownRequests] = await Promise.all([
    prisma.mentor_offers.findMany({
      where: { ...leafWhere(scope), mentor_user_id: scope.actorId },
      select: { id: true },
      take: MAX_PAGE,
    }),
    prisma.mentorship_requests.findMany({
      where: { ...leafWhere(scope), learner_user_id: scope.actorId },
      select: { id: true },
      take: MAX_PAGE,
    }),
  ]);
  const rows = await prisma.mentorship_proposals.findMany({
    where: {
      ...leafWhere(scope),
      state: 'PENDING_REVIEW',
      offer_id: { notIn: ownOffers.map((o) => o.id) },
      request_id: { notIn: ownRequests.map((r) => r.id) },
      ...(cursor
        ? {
            OR: [
              { created_at: { gt: cursor.created_at } },
              { created_at: cursor.created_at, id: { gt: cursor.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: take + 1,
  });
  const data = rows.slice(0, take);
  const last = data[data.length - 1];
  return { data, nextCursor: rows.length > take && last ? last.id : null };
}
/** Explainable factors only (programme/industry/availability); no score column. */
export async function createMentorshipProposal(
  prisma: PrismaService,
  scope: AlumniDmScope,
  dto: AlumniMentorshipProposalCreateDto,
) {
  const [request, offer] = await Promise.all([
    prisma.mentorship_requests.findFirst({
      where: { ...leafWhere(scope), id: dto.request_id, state: 'OPEN' },
    }),
    prisma.mentor_offers.findFirst({
      where: { ...leafWhere(scope), id: dto.offer_id, state: 'ACTIVE' },
    }),
  ]);
  if (!request || !offer) {
    throw new DomainException(
      ErrorCode.MENTORSHIP_NOT_FOUND,
      'Request or offer not found.',
    );
  }
  const factors = explainableFactors(offer, request);
  return replayOrCreate(
    () =>
      prisma.mentorship_proposals.findFirst({
        where: {
          ...leafWhere(scope),
          request_id: request.id,
          offer_id: offer.id,
        },
      }),
    () =>
      prisma.$transaction(async (tx) => {
        const proposal = await tx.mentorship_proposals.create({
          data: {
            ...leafWhere(scope),
            request_id: request.id,
            offer_id: offer.id,
            factors,
          },
        });
        await alumniDmAudit(
          tx,
          scope,
          'mentorship.proposal.created',
          'mentorship_proposal',
          proposal.id,
        );
        return proposal;
      }),
  );
}
