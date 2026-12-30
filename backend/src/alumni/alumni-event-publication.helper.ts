import { ApiProperty } from '@nestjs/swagger';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  eventPublishVerdict,
  hasCapability,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import { queueEventInvitations } from './alumni-event-invitation-dispatch.helper';
import {
  type AlumniOecActor,
  type AlumniOecDeps,
  enforce,
  refuse,
  replayOrConflict,
  requestDigest,
} from './alumni-onboarding-events-contribution.helper';

/**
 * Feature 48 FR-008 / US-48.5: publish ONE exact event version to the
 * server-derived approved audience, window and capacity.
 *
 * - Authority first: `alumni.event.publish` is read from the deny-by-default
 *   grant resolver; a missing or stale grant is refused before any domain read.
 * - The event version, its audience rule, window, capacity and provider come
 *   only from `ports.eventVersion`; recipients come only from
 *   `ports.deriveAudience`. No request field names an audience, a recipient
 *   list or an "all alumni" filter (such keys are refused 400 by the global
 *   forbidNonWhitelisted pipe before this helper runs).
 * - An unadmitted provider, a stale version, an invalid window/capacity or an
 *   underivable audience is refused BEFORE the transaction, so no publication,
 *   invitation or settlement row exists for a refused request.
 * - The publication row, the superseding of older published versions, every
 *   queued invitation and the audit row commit in one transaction.
 * - No fee, waiver, reservation or settlement fact is created here: fee
 *   policy belongs to the event model (BPB-ALUMNI-EVENT-MODEL) and is never
 *   invented by publication.
 * - `intent_id` replays the committed publication; the same intent with a
 *   different request is ALUMNI.INTENT.REUSED. The `Idempotency-Key` header is
 *   arbitrated by the global IdempotencyInterceptor
 *   (IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST on mismatch).
 */

/** Port contract: a derived audience holds at most 10 000 recipients. */
export const MAX_DERIVED_AUDIENCE = 10_000;
const PUBLICATION_TX_TIMEOUT_MS = 30_000;

/** Permitted minimum operator projection: no recipient identifier, no money. */
export class AlumniEventOpsPublicationResponseDto {
  @ApiProperty({ format: 'uuid' })
  publication_id!: string;

  @ApiProperty({ format: 'uuid' })
  event_id!: string;

  @ApiProperty({ minimum: 1 })
  event_version!: number;

  @ApiProperty({ enum: ['PUBLISHED', 'SUPERSEDED'] })
  state!: string;

  @ApiProperty({
    description: 'Server-derived recipients queued for invitation',
    minimum: 0,
  })
  audience_size!: number;

  @ApiProperty({
    description: 'Registration capacity from the approved event version',
    minimum: 1,
  })
  capacity!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  window_start!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  window_end!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  published_at!: string;
}

interface PublicationRow {
  id: string;
  organization_id: string;
  event_id: string;
  event_version: number;
  state: string;
  audience_size: number;
  capacity: number;
  window_start: Date;
  window_end: Date;
  published_by: string;
  created_at: Date;
}

const PUBLICATION_SELECT = {
  id: true,
  organization_id: true,
  event_id: true,
  event_version: true,
  state: true,
  audience_size: true,
  capacity: true,
  window_start: true,
  window_end: true,
  published_by: true,
  created_at: true,
} as const;

export function publicationProjection(
  row: PublicationRow,
): AlumniEventOpsPublicationResponseDto {
  return {
    publication_id: row.id,
    event_id: row.event_id,
    event_version: row.event_version,
    state: row.state,
    audience_size: row.audience_size,
    capacity: row.capacity,
    window_start: row.window_start.toISOString(),
    window_end: row.window_end.toISOString(),
    published_at: row.created_at.toISOString(),
  };
}

const publicationDigest = (r: {
  organization_id: string;
  event_id: string;
  event_version: number;
  published_by: string;
}) =>
  requestDigest({
    organization_id: r.organization_id,
    event_id: r.event_id,
    event_version: r.event_version,
    published_by: r.published_by,
  });

/** Same intent + same request → the committed publication; else INTENT.REUSED. */
async function replay(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  intentId: string,
  digest: string,
): Promise<AlumniEventOpsPublicationResponseDto | null> {
  // Tenant-wide lookup matches the (tenant_id, intent_id) unique key, so an
  // intent reused in another school of the tenant is refused, never re-run.
  const prior = await deps.prisma.alumni_event_publications.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intentId },
    select: PUBLICATION_SELECT,
  });
  const row = replayOrConflict(prior, (p) => publicationDigest(p) === digest);
  return row ? publicationProjection(row) : null;
}

export async function publishEventVersion(
  deps: AlumniOecDeps,
  ports: AlumniEventOpsPorts,
  actor: AlumniOecActor,
  eventId: string,
  requestedVersion: number,
  body: { intent_id: string },
  now: Date = new Date(),
): Promise<AlumniEventOpsPublicationResponseDto> {
  const operation = 'event.publish';
  // Stale or missing authority is refused before any domain read.
  if (!hasCapability(actor.capabilities, 'alumni.event.publish')) {
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  }
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const digest = publicationDigest({
    organization_id: actor.organizationId,
    event_id: eventId,
    event_version: requestedVersion,
    published_by: actor.userId,
  });
  const replayed = await replay(deps, actor, body.intent_id, digest);
  if (replayed) return replayed;

  // The exact version and its approved facts come only from the event model.
  const version = await ports.eventVersion(
    actor.tenantId,
    actor.organizationId,
    eventId,
    requestedVersion,
  );
  const derived = version?.audienceRuleVersionId
    ? await ports.deriveAudience(
        actor.tenantId,
        actor.organizationId,
        version.audienceRuleVersionId,
      )
    : null;
  const recipients = derived === null ? null : [...new Set(derived)];
  await enforce(
    deps,
    actor,
    operation,
    eventPublishVerdict({
      actorCapabilities: actor.capabilities,
      version,
      requestedVersion,
      derivedAudienceSize: recipients === null ? null : recipients.length,
      providerAdmitted: version?.providerSessionRef
        ? ports.providerAdmitted(version.providerSessionRef)
        : true,
    }),
  );
  if (!version!.id || recipients!.length > MAX_DERIVED_AUDIENCE) {
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
    });
  }

  // A version already published, or older than a published one, is stale.
  const newer = await deps.prisma.alumni_event_publications.findFirst({
    where: {
      ...scope,
      event_id: eventId,
      event_version: { gte: requestedVersion },
    },
    select: { id: true },
  });
  if (newer)
    await refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });

  try {
    const row = await deps.prisma.$transaction(
      async (tx) => {
        const created = await tx.alumni_event_publications.create({
          data: {
            ...scope,
            event_id: eventId,
            event_version_id: version!.id,
            event_version: requestedVersion,
            audience_rule_version_id: version!.audienceRuleVersionId!,
            audience_size: recipients!.length,
            capacity: version!.capacity!,
            window_start: version!.windowStart!,
            window_end: version!.windowEnd!,
            state: 'PUBLISHED',
            published_by: actor.userId,
            intent_id: body.intent_id,
            created_at: now,
          },
          select: PUBLICATION_SELECT,
        });
        // A published version is superseded, never deleted; its queued
        // invitations stay QUEUED and its dispatch is refused as stale.
        const superseded = await tx.alumni_event_publications.updateMany({
          where: {
            ...scope,
            event_id: eventId,
            state: 'PUBLISHED',
            event_version: { lt: requestedVersion },
          },
          data: { state: 'SUPERSEDED' },
        });
        const queued = await queueEventInvitations(
          tx,
          scope,
          created.id,
          recipients!,
        );
        await deps.audit.logAwait(
          {
            tenantId: actor.tenantId,
            userId: actor.userId,
            action: 'CREATE',
            resourceType: 'alumni.event.publication',
            resourceId: created.id,
            schoolId: actor.organizationId,
            // Counts and version only: never a recipient identifier.
            changes: {
              event_id: eventId,
              event_version: requestedVersion,
              audience_rule_version_id: version!.audienceRuleVersionId,
              invitations_queued: queued,
              superseded_publications: superseded.count,
            },
          },
          { tx },
        );
        return created;
      },
      { timeout: PUBLICATION_TX_TIMEOUT_MS },
    );
    return publicationProjection(row);
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    // A concurrent duplicate: replay our own intent, or the version was taken.
    const raced = await replay(deps, actor, body.intent_id, digest);
    if (raced) return raced;
    return refuse(deps, actor, operation, {
      code: ErrorCode.ALUMNI_VERSION_STALE,
    });
  }
}

/**
 * FR-008: the audience is server-derived only. Body keys are refused by the
 * global forbidNonWhitelisted pipe; query strings carry no DTO there, so any
 * query key (e.g. `?audience=ALL_ALUMNI`) is refused here with the same 400
 * before any domain read.
 */
export function rejectClientAudienceQuery(query: object | undefined): void {
  if (query && Object.keys(query).length > 0) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'The audience is derived by the server; query parameters are not accepted.',
    );
  }
}
