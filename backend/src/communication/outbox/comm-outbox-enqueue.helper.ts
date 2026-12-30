import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { measureSmsSegments } from '../sms/sms-segmentation.helper';
import { ACTIVE_STATES } from '../recipient-link-rules.helper';
import {
  assertReservationFits,
  lockActiveSmsBudget,
} from './comm-outbox-reserve.helper';
import {
  OUTBOX_AUDIENCE_LIMIT,
  OUTBOX_AUDIENCE_TOO_LARGE,
  OUTBOX_INTENT_REUSED,
  OUTBOX_NO_RECIPIENTS,
  OUTBOX_QUEUED,
  outboxDigest,
  toOutboxItem,
} from './comm-outbox-rules.helper';
import type {
  CommOutboxAudienceDto,
  CommOutboxEnqueueDto,
  CommOutboxEnqueueResponseDto,
} from '../dto/comm-outbox.dto';
import { summarizeAudienceMaterialization } from '../announcement-versions/announcement-version-content.helper';

const BATCH_SELECT = {
  id: true,
  state: true,
  purpose: true,
  recipient_relationship_id: true,
  reserved_segments: true,
  suppression_reason: true,
  created_at: true,
  request_digest: true,
} as const;

function respond(
  dto: CommOutboxEnqueueDto,
  rows: Array<Prisma.comm_outboxGetPayload<{ select: typeof BATCH_SELECT }>>,
  replayed: boolean,
  audience: CommOutboxAudienceDto,
): CommOutboxEnqueueResponseDto {
  return {
    intent_id: dto.intent_id,
    replayed,
    audience,
    queued: rows.length,
    reserved_segments: rows.reduce(
      (sum, row) => sum + row.reserved_segments,
      0,
    ),
    items: rows.map(toOutboxItem),
  };
}

/**
 * features/feature-09 FR-013 (BP-BLUEPRINT-0285-R03-AC-001). The audience the server
 * materialised for one accepted batch: the estimate (distinct learners asked for), the
 * learners excluded because no current relationship exists for the purpose, and the
 * recipients actually committed. Never a caller-supplied count (a CSV total is not an
 * input). A batch with exclusions is PARTIAL; it is never reported as complete.
 */
function audienceOf(
  estimated: number,
  committed: number,
  excluded: number,
): CommOutboxAudienceDto {
  return summarizeAudienceMaterialization({
    estimated,
    committed,
    excluded,
    materialization_complete: excluded === 0,
  });
}

/** The figures recorded with the acceptance, read back when the batch is replayed. */
async function recordedAudience(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  tenantId: string,
  intentId: string,
  committed: number,
): Promise<CommOutboxAudienceDto> {
  const acceptance = await tx.audit_logs.findFirst({
    where: {
      tenant_id: tenantId,
      resource_type: 'comm_outbox_batch',
      resource_id: intentId,
    },
    select: { changes: true },
  });
  const changes = (acceptance?.changes ?? {}) as Record<string, unknown>;
  const estimated = changes.estimated_learners;
  const excluded = changes.excluded_learners;
  if (typeof estimated === 'number' && typeof excluded === 'number') {
    return audienceOf(estimated, committed, excluded);
  }
  // No recorded figures: never claim a complete audience.
  return { estimated: null, committed, excluded: 0, status: 'PARTIAL' };
}

/**
 * features/feature-09 FR-023 + FR-015 + FR-017. One transaction accepts a message:
 * it resolves the audience only from relationships established for the purpose and
 * current now, reserves the segments under the locked budget row, writes one outbox
 * row per recipient (each carrying its relationship id and the purpose) and writes the
 * audit row. A learner with no relationship for the purpose yields no recipient. A
 * reused intent_id replays the same batch; a different body under it is refused.
 */
export interface OutboxEnqueueArgs {
  tenantId: string;
  actorId: string;
  dto: CommOutboxEnqueueDto;
  body: string;
  now: Date;
}

export function enqueueOutboxTx(
  prisma: Pick<PrismaService, '$transaction'>,
  args: OutboxEnqueueArgs,
): Promise<CommOutboxEnqueueResponseDto> {
  return prisma.$transaction((tx) => enqueueOutboxIn(tx, args));
}

/**
 * The same acceptance on a transaction the caller already owns, so a producer
 * (an attendance mark) writes its outbox rows atomically with its own effect.
 */
export async function enqueueOutboxIn(
  tx: Prisma.TransactionClient,
  args: OutboxEnqueueArgs,
): Promise<CommOutboxEnqueueResponseDto> {
  const { tenantId, actorId, dto, body, now } = args;
  const digest = outboxDigest({
    organizationId: dto.organization_id,
    purpose: dto.purpose,
    body,
    learnerRefs: dto.learner_refs,
  });
  const policy = await lockActiveSmsBudget(tx, tenantId, now);
  const prior = await tx.comm_outbox.findMany({
    where: { tenant_id: tenantId, batch_intent_id: dto.intent_id },
    select: BATCH_SELECT,
    orderBy: { id: 'asc' },
    take: OUTBOX_AUDIENCE_LIMIT + 1,
  });
  if (prior.length > 0) {
    if (prior.some((row) => row.request_digest !== digest)) {
      throw new ConflictException(OUTBOX_INTENT_REUSED);
    }
    return respond(
      dto,
      prior,
      true,
      await recordedAudience(tx, tenantId, dto.intent_id, prior.length),
    );
  }
  const links = await tx.comm_recipient_relationships.findMany({
    where: {
      tenant_id: tenantId,
      learner_ref: { in: dto.learner_refs },
      purpose: dto.purpose,
      state: { in: ACTIVE_STATES },
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { id: true, person_ref: true, learner_ref: true },
    orderBy: { id: 'asc' },
    take: OUTBOX_AUDIENCE_LIMIT + 1,
  });
  if (links.length > OUTBOX_AUDIENCE_LIMIT) {
    throw new UnprocessableEntityException(OUTBOX_AUDIENCE_TOO_LARGE);
  }
  // One message per person: a guardian of two learners is one recipient.
  const byPerson = new Map<string, string>();
  for (const link of links) {
    if (!byPerson.has(link.person_ref)) byPerson.set(link.person_ref, link.id);
  }
  const covered = new Set(links.map((link) => link.learner_ref));
  const estimated = new Set(dto.learner_refs).size;
  const excluded = [...new Set(dto.learner_refs)].filter(
    (learner) => !covered.has(learner),
  ).length;
  if (byPerson.size === 0) {
    throw new UnprocessableEntityException(OUTBOX_NO_RECIPIENTS);
  }
  const segments = measureSmsSegments(body).segments;
  await assertReservationFits(tx, tenantId, policy, body, byPerson.size);
  await tx.comm_outbox.createMany({
    data: [...byPerson.values()].map((relationshipId) => ({
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      channel: 'sms',
      purpose: dto.purpose,
      recipient_relationship_id: relationshipId,
      body,
      reserved_segments: segments,
      budget_version: policy.version,
      state: OUTBOX_QUEUED,
      batch_intent_id: dto.intent_id,
      request_digest: digest,
      enqueued_by: actorId,
    })),
  });
  const rows = await tx.comm_outbox.findMany({
    where: { tenant_id: tenantId, batch_intent_id: dto.intent_id },
    select: BATCH_SELECT,
    orderBy: { id: 'asc' },
    take: OUTBOX_AUDIENCE_LIMIT + 1,
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorId,
      action: 'CREATE',
      resource_type: 'comm_outbox_batch',
      resource_id: dto.intent_id,
      changes: {
        organization_id: dto.organization_id,
        purpose: dto.purpose,
        recipients: rows.length,
        estimated_learners: estimated,
        excluded_learners: excluded,
        reserved_segments: segments * rows.length,
        budget_version: policy.version,
      },
      status: 'success',
    },
  });
  return respond(
    dto,
    rows,
    false,
    audienceOf(estimated, rows.length, excluded),
  );
}
