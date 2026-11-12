import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { LMS_JOURNEY_CAPABILITY } from '../../common/capabilities/lms-assignment-journey.capabilities';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import {
  assertJourneyStaffAuthority,
  assertSameIntent,
  isUniqueViolation,
  journeyDigest,
  journeyIdempotencyKey,
  journeyNotFound,
  journeyPageSize,
  resolveJourneyAssignment,
} from '../lms-assignment-journey.helper';
import {
  type PublicationBody,
  deriveAudience,
  latestVersionNo,
  publicationBody,
  writePublication,
} from './lms-assignment-publication.helper';
import { enqueueExternalDeliveries } from './lms-assignment-notification.helper';
import { isDeliveryRetryAvailable } from './lms-assignment-delivery-retry.helper';
import {
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyPublishDto,
} from '../dto/lms-assignment-journey.dto';

export interface PublishOutcome {
  replayed: boolean;
  body: PublicationBody;
}

/** US-64.1 / FR-001..FR-003: atomic versioned publication to a server-derived audience. */
@Injectable()
export class LmsAssignmentPublicationService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    tenantId: string,
    actorId: string,
    assignmentId: string,
    dto: LmsAssignmentJourneyPublishDto,
    idempotencyHeader?: string,
  ): Promise<PublishOutcome> {
    const scope = await resolveJourneyAssignment(this.prisma, tenantId, assignmentId);
    await assertJourneyStaffAuthority(this.prisma, scope, actorId, LMS_JOURNEY_CAPABILITY.PUBLISH);
    const digest = journeyDigest({
      op: LMS_JOURNEY_OPERATION.PUBLISH,
      tenantId,
      organizationId: scope.organizationId,
      assignmentId,
      actorId,
      version: dto.version,
    });
    const replay = await this.replay(scope, dto.intent_id, digest);
    if (replay) return replay;

    if ((await latestVersionNo(this.prisma, scope)) !== dto.version) {
      throw new DomainException(
        ErrorCode.LMS_ASSIGNMENT_STALE_VERSION,
        'A newer version was published; reload before publishing.',
      );
    }
    const audience = await deriveAudience(this.prisma, scope);
    if (!audience.length) {
      throw new DomainException(
        ErrorCode.LMS_ASSIGNMENT_AUDIENCE_EMPTY,
        'The class has no enrolled learner to publish to.',
      );
    }
    let body: PublicationBody;
    try {
      body = await this.prisma.$transaction((tx) =>
        writePublication(tx, {
          scope,
          actorId,
          intentId: dto.intent_id,
          idempotencyKey: journeyIdempotencyKey(idempotencyHeader, dto.intent_id),
          effectDigest: digest,
          versionNo: dto.version + 1,
          audience,
          now: new Date(),
        }),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.replay(scope, dto.intent_id, digest);
      if (raced) return raced;
      throw new DomainException(
        ErrorCode.LMS_ASSIGNMENT_STALE_VERSION,
        'A concurrent publication won; reload before publishing.',
      );
    }
    // FR-003: external channels only after the commit; none is enabled (O-64-2).
    await enqueueExternalDeliveries(
      this.prisma,
      { tenantId, organizationId: scope.organizationId, publicationId: body.publicationId },
      audience.map((member) => member.principalId),
    );
    return { replayed: false, body };
  }

  private async replay(
    scope: Awaited<ReturnType<typeof resolveJourneyAssignment>>,
    intentId: string,
    digest: string,
  ): Promise<PublishOutcome | null> {
    const prior = await this.prisma.assignment_publications.findFirst({
      where: { tenant_id: scope.tenantId, intent_id: intentId },
      select: {
        id: true,
        organization_id: true,
        assignment_id: true,
        version_id: true,
        audience_count: true,
        effect_digest: true,
      },
    });
    if (!prior) return null;
    // The digest binds leaf and assignment, so an intent reused elsewhere fails here too.
    assertSameIntent(prior.effect_digest, digest);
    return { replayed: true, body: await publicationBody(this.prisma, scope, prior) };
  }

  /** Per-recipient delivery state; recipient ids are opaque principal refs. */
  async listDeliveries(
    tenantId: string,
    actorId: string,
    assignmentId: string,
    publicationId: string,
    query: LmsAssignmentJourneyPageQueryDto,
  ) {
    const scope = await resolveJourneyAssignment(this.prisma, tenantId, assignmentId);
    await assertJourneyStaffAuthority(this.prisma, scope, actorId, LMS_JOURNEY_CAPABILITY.PUBLISH);
    const publication = await this.prisma.assignment_publications.findFirst({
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
    const rows = await this.prisma.assignment_deliveries.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: scope.organizationId,
        publication_id: publication.id,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: take + 1,
      select: { id: true, recipient_principal_id: true, channel: true, state: true, updated_at: true },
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
}
