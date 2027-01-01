import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { Prisma as PrismaSql } from '@prisma/client';
import { beforeWrite } from '../../common/errors/before-write.helper';
import { ProvenNoEffectConflict } from '../../common/errors/proven-no-effect-conflict.exception';
import { reviewedDispatchDigest } from './comm-dispatch-digest.helper';
import type { CommDispatchLiveAuthority } from './comm-dispatch-live-authority';
import {
  requireCommCapability,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';
import {
  resolveDispatchContext,
  refuseDispatch,
} from './comm-dispatch-context.helper';
import { measureSmsSegments } from '../sms/sms-segmentation.helper';
import {
  assertReservationFits,
  lockActiveSmsBudget,
} from './comm-outbox-reserve.helper';
import {
  OUTBOX_INTENT_REUSED,
  OUTBOX_NO_RECIPIENTS,
  OUTBOX_QUEUED,
} from './comm-outbox-rules.helper';
import {
  resolveDispatchAudience,
  recordedDispatchAudience,
  type DispatchAudience,
} from './comm-dispatch-audience.helper';
import type {
  CommDispatchDto,
  CommDispatchResponseDto,
} from '../dto/comm-dispatch.dto';

/** Refusal labels of the conversation dispatch (FR-023). */
export const DISPATCH_INTENT_REUSED = 'COMM_DISPATCH_INTENT_REUSED';
export const DISPATCH_BODY_EMPTY = 'COMM_DISPATCH_BODY_EMPTY';
export const DISPATCH_BODY_TOO_LONG = 'COMM_DISPATCH_BODY_TOO_LONG';
export const DISPATCH_MIXED_SCHOOLS = 'COMM_DISPATCH_MIXED_SCHOOLS';

export const DISPATCH_CONTENT_CHANGED = 'COMM_DISPATCH_CONTENT_CHANGED';

export interface DispatchAcceptArgs {
  tenantId: string;
  actorId: string;
  /** The provider session whose second factor is read again after the locks. */
  sessionId: string | null;
  authority: CommDispatchLiveAuthority;
  dto: CommDispatchDto;
  grants: CommCapabilityGrantSource;
  now: Date;
}

/** Digest of the semantic request: a replayed intent must match it exactly. */
export function dispatchDigest(
  organizationId: string,
  dto: CommDispatchDto,
  body: string,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        organization_id: organizationId,
        body,
        message_ref: dto.message_ref,
        audience_ref: dto.audience_ref,
        channels: [...new Set(dto.channels)].sort(),
      }),
    )
    .digest('hex');
}

function respond(
  messageId: string,
  dto: CommDispatchDto,
  replayed: boolean,
  audience: DispatchAudience,
  operationRefs: string[],
): CommDispatchResponseDto {
  return {
    message_id: messageId,
    intent_id: dto.intent_id,
    replayed,
    audience,
    operation_refs: operationRefs,
  };
}

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). One transaction accepts a
 * conversation dispatch: it locks the tenant's SMS budget, resolves the audience from
 * current relationships for the purpose, reserves the segments, and writes the message,
 * one recipient operation and one outbox row per recipient, and the audit row. Nothing
 * is sent here; the outbox worker performs the effect after acceptance commits. A
 * replayed intent returns the stored message and its operation refs.
 */
export function acceptDispatchTx(
  prisma: Pick<PrismaService, '$transaction'>,
  args: DispatchAcceptArgs,
): Promise<CommDispatchResponseDto> {
  return prisma.$transaction((tx) => acceptDispatchIn(tx, args));
}

/** Every check and read of an acceptance: whatever it refuses wrote nothing. */
async function planDispatch(
  tx: Prisma.TransactionClient,
  args: DispatchAcceptArgs,
) {
  const { tenantId, actorId, dto, now } = args;
  if (dto.channels.length !== 1 || dto.channels[0] !== 'sms') refuseDispatch();
  const { audience: definition, body } = await resolveDispatchContext(
    tx,
    tenantId,
    actorId,
    dto,
  );
  const organizationId = definition.organization_id;
  for (const channel of dto.channels) {
    try {
      await requireCommCapability(args.grants, {
        tenantId,
        actorId,
        organizationId,
        capability: 'communication.dispatch',
        resourceRef: definition.id,
        purpose: definition.purpose,
        channel,
      });
    } catch {
      refuseDispatch();
    }
  }
  await tx.$queryRaw(
    PrismaSql.sql`SELECT pg_advisory_xact_lock(hashtextextended(${tenantId + ':' + dto.intent_id}, 0))`,
  );
  const digest = dispatchDigest(organizationId, dto, body);
  const requireLive = () =>
    args.authority.require(tx, {
      tenantId,
      organizationId,
      actorId,
      sessionId: args.sessionId,
    });
  const prior = await tx.comm_messages.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      sender_principal_id: actorId,
      intent_id: dto.intent_id,
    },
    select: {
      id: true,
      request_digest: true,
      recipient_operations: {
        where: { tenant_id: tenantId, organization_id: organizationId },
        select: { id: true },
        orderBy: { id: 'asc' },
      },
    },
  });
  if (prior) {
    if (prior.request_digest !== digest) {
      throw new ConflictException(DISPATCH_INTENT_REUSED);
    }
    await requireLive();
    const operationRefs = prior.recipient_operations.map((op) => op.id);
    const replay = respond(
      prior.id,
      dto,
      true,
      await recordedDispatchAudience(
        tx,
        tenantId,
        organizationId,
        actorId,
        dto.intent_id,
        operationRefs.length,
      ),
      operationRefs,
    );
    return { replay };
  }
  // The same intent already names an SMS batch: refuse rather than collide on the
  // outbox batch key.
  const batchUsed = await tx.comm_outbox.findFirst({
    where: { tenant_id: tenantId, batch_intent_id: dto.intent_id },
    select: { id: true },
  });
  if (batchUsed) throw new ConflictException(OUTBOX_INTENT_REUSED);
  const alreadyDispatched = await tx.comm_messages.findFirst({
    where: {
      id: dto.message_ref,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (alreadyDispatched) throw new ConflictException(DISPATCH_INTENT_REUSED);
  const policy = await lockActiveSmsBudget(tx, tenantId, now);
  // The budget lock is the longest wait: the grant, the factor and the words the
  // sender was shown are decided after it.
  await requireLive();
  if (
    dto.reviewed_digest !==
    reviewedDispatchDigest(dto.message_ref, dto.audience_ref, body)
  ) {
    throw new ProvenNoEffectConflict(
      DISPATCH_CONTENT_CHANGED,
      DISPATCH_CONTENT_CHANGED,
    );
  }

  const audience = await resolveDispatchAudience(
    tx,
    tenantId,
    organizationId,
    definition,
    now,
  );
  if (audience.recipients.length === 0) {
    throw new UnprocessableEntityException(OUTBOX_NO_RECIPIENTS);
  }
  const segments = measureSmsSegments(body).segments;
  await assertReservationFits(
    tx,
    tenantId,
    policy,
    body,
    audience.recipients.length,
  );
  return { definition, body, digest, policy, audience, segments };
}

export async function acceptDispatchIn(
  tx: Prisma.TransactionClient,
  args: DispatchAcceptArgs,
): Promise<CommDispatchResponseDto> {
  const { tenantId, actorId, dto } = args;
  const plan = await beforeWrite(() => planDispatch(tx, args));
  if (plan.replay) return plan.replay;
  const { definition, body, digest, policy, audience, segments } = plan;
  const organizationId = definition.organization_id;

  const messageId = dto.message_ref;
  await tx.comm_messages.create({
    data: {
      id: messageId,
      tenant_id: tenantId,
      organization_id: organizationId,
      sender_principal_id: actorId,
      purpose: definition.purpose,
      conversation_id: definition.conversation_id,
      audience_ref: definition.id,
      locale: definition.locale,
      body_sanitized: body,
      intent_id: dto.intent_id,
      request_digest: digest,
    },
  });
  const operations = audience.recipients.map((recipient) => ({
    id: randomUUID(),
    ...recipient,
  }));
  await tx.comm_recipient_operations.createMany({
    data: operations.map((op) => ({
      id: op.id,
      tenant_id: tenantId,
      organization_id: organizationId,
      message_id: messageId,
      recipient_principal_id: op.principalId,
      recipient_relationship_id: op.relationshipId,
      channel: 'sms',
      state: 'queued',
    })),
  });
  await tx.comm_outbox.createMany({
    data: operations.map((op) => ({
      tenant_id: tenantId,
      organization_id: organizationId,
      channel: 'sms',
      purpose: definition.purpose,
      recipient_relationship_id: op.relationshipId,
      reserved_segments: segments,
      budget_version: policy.version,
      state: OUTBOX_QUEUED,
      batch_intent_id: dto.intent_id,
      request_digest: digest,
      enqueued_by: actorId,
      message_id: messageId,
      recipient_operation_id: op.id,
    })),
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorId,
      action: 'CREATE',
      resource_type: 'comm_message_dispatch',
      resource_id: dto.intent_id,
      changes: {
        event: 'comm.dispatch.accepted',
        message_id: messageId,
        organization_id: organizationId,
        purpose: definition.purpose,
        channels: dto.channels,
        recipients: operations.length,
        estimated_learners: audience.estimated,
        excluded_learners: audience.excluded,
        reserved_segments: segments * operations.length,
        budget_version: policy.version,
      },
      status: 'success',
    },
  });
  return respond(
    messageId,
    dto,
    false,
    {
      estimated: audience.estimated,
      committed: operations.length,
      excluded: audience.excluded,
      status: audience.excluded === 0 ? 'COMPLETE' : 'PARTIAL',
    },
    operations.map((op) => op.id),
  );
}
