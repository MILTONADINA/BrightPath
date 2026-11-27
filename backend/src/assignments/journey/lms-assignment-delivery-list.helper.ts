import { PrismaService } from '../../prisma/prisma.service';
import { LMS_JOURNEY_CAPABILITY } from '../../common/capabilities/lms-assignment-journey.capabilities';
import {
  assertJourneyStaffAuthority,
  journeyNotFound,
  journeyPageSize,
  resolveJourneyAssignment,
} from '../lms-assignment-journey.helper';
import { isDeliveryRetryAvailable } from './lms-assignment-delivery-retry.helper';
import { LmsAssignmentJourneyPageQueryDto } from '../dto/lms-assignment-journey.dto';

export async function listPublicationDeliveries(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  assignmentId: string,
  publicationId: string,
  query: LmsAssignmentJourneyPageQueryDto,
) {
  const scope = await resolveJourneyAssignment(prisma, tenantId, assignmentId);
  await assertJourneyStaffAuthority(
    prisma,
    scope,
    actorId,
    LMS_JOURNEY_CAPABILITY.PUBLISH,
  );
  const publication = await prisma.assignment_publications.findFirst({
    where: {
      id: publicationId,
      tenant_id: tenantId,
      organization_id: scope.organizationId,
      assignment_id: assignmentId,
    },
    select: { id: true },
  });
  if (!publication) throw journeyNotFound();
  const take = journeyPageSize(query.limit);
  const rows = await prisma.assignment_deliveries.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: scope.organizationId,
      publication_id: publication.id,
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: take + 1,
    select: {
      id: true,
      recipient_principal_id: true,
      channel: true,
      state: true,
      updated_at: true,
    },
  });
  const page = rows.slice(0, take);
  return {
    data: page.map((row) => ({
      deliveryId: row.id,
      recipientRef: row.recipient_principal_id,
      channel: row.channel,
      state: row.state,
      updatedAt: row.updated_at.toISOString(),
      retryAvailable: isDeliveryRetryAvailable(row.channel, row.state),
    })),
    nextCursor: rows.length > take ? page[page.length - 1].id : null,
  };
}
