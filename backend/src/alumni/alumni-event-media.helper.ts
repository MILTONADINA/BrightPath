import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  hasCapability,
  mediaPublishVerdict,
  permissionsFromParticipation,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import {
  type AlumniOecActor,
  type AlumniOecDeps,
  domainError,
  enforce,
  notFound,
  refuse,
  replayOrConflict,
  requestDigest,
} from './alumni-onboarding-events-contribution.helper';

/**
 * Feature 48 FR-012 / US-48.7: event media versions.
 *
 * A draft records one exact media object, approved fields, audience and the
 * identifiable subjects (registrations of this event in this tenant and leaf
 * school). Publishing needs the `alumni.event.media.publish` capability from
 * the grant resolver only: participant consent never creates that capability
 * and attendance derives no media permission (`permissionsFromParticipation`).
 *
 * At publish time, and never earlier, each subject's media consent is re-read
 * through `ports.mediaConsentCurrent`. A withdrawn grant, a different actor
 * than the draft's publisher, a different audience or version denies the
 * disclosure with the `event_media_denied` signal (audited, fail closed). The
 * DRAFT -> PUBLISHED move is a compare-and-set together with its audit row, so
 * a retry (same intent) answers the one committed, attributable version.
 */

const MEDIA_STATE_DRAFT = 'DRAFT';
const MEDIA_STATE_PUBLISHED = 'PUBLISHED';

/** Minimum projection: never the subject identifiers. */
export class AlumniEventOpsMediaVersionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  event_id!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ isArray: true, type: String })
  fields!: string[];

  @ApiProperty()
  audience!: string;

  @ApiProperty({ enum: [MEDIA_STATE_DRAFT, MEDIA_STATE_PUBLISHED] })
  state!: string;

  @ApiProperty({
    description: 'Identifiable subjects recorded on the version',
    minimum: 0,
  })
  subject_count!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;
}

type MediaRow = {
  id: string;
  event_id: string;
  version: number;
  fields: string[];
  audience: string;
  state: string;
  object_ref: string;
  subject_participant_ids: string[];
  publisher_id: string;
  publish_intent_id: string | null;
  published_at: Date | null;
};

function project(row: MediaRow): AlumniEventOpsMediaVersionResponseDto {
  return {
    id: row.id,
    event_id: row.event_id,
    version: row.version,
    fields: [...row.fields],
    audience: row.audience,
    state: row.state,
    subject_count: row.subject_participant_ids.length,
    published_at: row.published_at ? row.published_at.toISOString() : null,
  };
}

const scopeOf = (actor: AlumniOecActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

/** The event must belong to this tenant and to the actor's leaf school. */
async function assertEventInLeaf(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  eventId: string,
) {
  const event = await deps.prisma.alumni_events.findFirst({
    where: {
      id: eventId,
      tenant_id: actor.tenantId,
      users: {
        is: {
          staff: {
            is: { organization_id: actor.organizationId, deleted_at: null },
          },
        },
      },
    },
    select: { id: true },
  });
  if (!event) throw notFound();
}

/** Every subject is a registration of this event, tenant and leaf school. */
async function subjectsAreRegistrations(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  eventId: string,
  ids: string[],
): Promise<boolean> {
  if (ids.length === 0) return true;
  const found = await deps.prisma.alumni_event_registrations.count({
    where: {
      id: { in: ids },
      event_id: eventId,
      tenant_id: actor.tenantId,
      alumni: {
        is: {
          tenant_id: actor.tenantId,
          students: { is: { organization_id: actor.organizationId } },
        },
      },
    },
  });
  return found === ids.length;
}

export interface MediaDraftInput {
  intent_id: string;
  object_ref: string;
  fields: string[];
  audience: string;
  subject_participant_ids: string[];
}

function draftDigest(eventId: string, body: MediaDraftInput): string {
  return requestDigest({
    event_id: eventId,
    object_ref: body.object_ref,
    fields: [...body.fields].sort(),
    audience: body.audience,
    subjects: [...body.subject_participant_ids].sort(),
  });
}

export async function draftEventMedia(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  eventId: string,
  body: MediaDraftInput,
) {
  const scope = scopeOf(actor);
  const prior = (await deps.prisma.alumni_event_media_versions.findFirst({
    where: { ...scope, intent_id: body.intent_id },
  })) as MediaRow | null;
  const replay = replayOrConflict(
    prior,
    (row) =>
      row.publisher_id === actor.userId &&
      draftDigest(row.event_id, {
        intent_id: body.intent_id,
        object_ref: row.object_ref,
        fields: row.fields,
        audience: row.audience,
        subject_participant_ids: row.subject_participant_ids,
      }) === draftDigest(eventId, body),
  );
  if (replay) return project(replay);

  // Capability comes only from the grant resolver; attendance derives nothing.
  if (
    !hasCapability(actor.capabilities, 'alumni.event.media.publish') ||
    permissionsFromParticipation().media
  ) {
    await refuse(deps, actor, 'event.media.draft', {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
      signal: 'event_media_denied',
    });
  }
  await assertEventInLeaf(deps, actor, eventId);
  if (
    !(await subjectsAreRegistrations(
      deps,
      actor,
      eventId,
      body.subject_participant_ids,
    ))
  )
    throw notFound();

  try {
    return await deps.prisma.$transaction(
      async (tx) => {
        const latest = await tx.alumni_event_media_versions.findFirst({
          where: { ...scope, event_id: eventId, object_ref: body.object_ref },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const row = (await tx.alumni_event_media_versions.create({
          data: {
            ...scope,
            event_id: eventId,
            object_ref: body.object_ref,
            fields: body.fields,
            audience: body.audience,
            version: (latest?.version ?? 0) + 1,
            subject_participant_ids: body.subject_participant_ids,
            publisher_id: actor.userId,
            state: MEDIA_STATE_DRAFT,
            intent_id: body.intent_id,
          },
        })) as MediaRow;
        await deps.audit.logAwait(
          {
            tenantId: actor.tenantId,
            userId: actor.userId,
            action: 'CREATE',
            resourceType: 'alumni.event.media.drafted',
            resourceId: row.id,
            schoolId: actor.organizationId,
            changes: {
              version: row.version,
              audience: row.audience,
              subject_count: row.subject_participant_ids.length,
            },
          },
          { tx },
        );
        return project(row);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      // A concurrent request with the same intent committed first.
      const committed =
        (await deps.prisma.alumni_event_media_versions.findFirst({
          where: { ...scope, intent_id: body.intent_id },
        })) as MediaRow | null;
      if (
        committed &&
        committed.publisher_id === actor.userId &&
        committed.event_id === eventId
      )
        return project(committed);
      throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
    }
    throw error;
  }
}

export interface MediaPublishInput {
  intent_id: string;
  version: number;
  audience: string;
}

export async function publishEventMedia(
  deps: AlumniOecDeps,
  ports: AlumniEventOpsPorts,
  actor: AlumniOecActor,
  eventId: string,
  mediaId: string,
  body: MediaPublishInput,
  now: Date = new Date(),
) {
  const scope = scopeOf(actor);
  // Retry: the same publish intent answers the committed version only.
  const prior = (await deps.prisma.alumni_event_media_versions.findFirst({
    where: { ...scope, publish_intent_id: body.intent_id },
  })) as MediaRow | null;
  const replay = replayOrConflict(
    prior,
    (row) =>
      row.id === mediaId &&
      row.event_id === eventId &&
      row.version === body.version &&
      row.audience === body.audience &&
      row.publisher_id === actor.userId,
  );
  if (replay) return project(replay);

  const media = (await deps.prisma.alumni_event_media_versions.findFirst({
    where: { ...scope, id: mediaId, event_id: eventId },
  })) as MediaRow | null;
  if (!media) throw notFound();
  // A version is published once; another intent cannot re-attribute it.
  if (media.state !== MEDIA_STATE_DRAFT) {
    await refuse(deps, actor, 'event.media.publish', {
      code: ErrorCode.ALUMNI_VERSION_STALE,
      signal: 'event_media_denied',
    });
  }

  // Consent is re-read now, at publication, for every identifiable subject.
  let withoutConsent = 0;
  for (const participantId of media.subject_participant_ids) {
    const current = await ports.mediaConsentCurrent(
      actor.tenantId,
      actor.organizationId,
      eventId,
      participantId,
    );
    if (current !== true) withoutConsent += 1;
  }
  await enforce(
    deps,
    actor,
    'event.media.publish',
    mediaPublishVerdict({
      actorCapabilities: actor.capabilities,
      actorIsDraftPublisher: media.publisher_id === actor.userId,
      draftAudience: media.audience,
      requestedAudience: body.audience,
      draftVersion: media.version,
      requestedVersion: body.version,
      subjectsWithoutCurrentConsent: withoutConsent,
    }),
  );

  return deps.prisma.$transaction(async (tx) => {
    const moved = await tx.alumni_event_media_versions.updateMany({
      where: {
        ...scope,
        id: mediaId,
        event_id: eventId,
        state: MEDIA_STATE_DRAFT,
        version: media.version,
        audience: media.audience,
        publisher_id: actor.userId,
      },
      data: {
        state: MEDIA_STATE_PUBLISHED,
        publish_intent_id: body.intent_id,
        published_at: now,
      },
    });
    if (moved.count !== 1) throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'UPDATE',
        resourceType: 'alumni.event.media.published',
        resourceId: mediaId,
        schoolId: actor.organizationId,
        changes: {
          version: media.version,
          audience: media.audience,
          fields: media.fields,
        },
      },
      { tx },
    );
    return project({
      ...media,
      state: MEDIA_STATE_PUBLISHED,
      publish_intent_id: body.intent_id,
      published_at: now,
    });
  });
}
