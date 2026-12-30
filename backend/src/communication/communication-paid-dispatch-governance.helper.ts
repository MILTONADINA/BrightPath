import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import {
  type ActorRoleRow,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { CommunicationActorContext } from './communication-actor-scope.helper';
import {
  canonicalCommunicationChannel,
  communicationMatrixRowsForChannel,
} from './comm-send-permission-channel.helper';
import {
  authorizedCommunicationRecipientKeys,
  isAuthorizedCommunicationRecipient,
} from './communication-recipient-authorization.helper';
import { evaluateCommSendPermission } from './comm-send-permission.guard';
import { claimCommDailySlot } from './comm-send-governance.helper';
import type { DispatchCommunication } from './communications-dispatch.helper';
import { RecipientType, type RecipientItemDto } from './dto/communications.dto';
import {
  whatsAppDispatchAdapterFor,
  whatsAppDispatchDisabledError,
} from './whatsapp/whatsapp-dispatch.adapter';
import {
  reserveSmsDispatch,
  SMS_SYSTEM_DAILY_LIMIT,
  type SmsDispatchContext,
} from './sms/sms-dispatch-governance.helper';

export const SAVED_SMS_RECIPIENT_LIMIT = 100;
export const SAVED_SMS_MESSAGE_LIMIT = 1600;
const SMS_ROUTE_ROLES = [APP_ROLES.ADMIN, APP_ROLES.PRINCIPAL] as const;
const paidDispatchPermits = new WeakSet<object>();

export interface PaidCommunicationDispatchPermit {
  readonly tenantId: string;
  readonly communicationId: string;
  readonly channel: 'sms';
  readonly recipientCount: number;
}

export interface ClaimedCommunicationDispatch {
  communication: DispatchCommunication;
  paidPermit?: PaidCommunicationDispatchPermit;
}

type LockedCommunication = DispatchCommunication & { status: string | null };
type LockedRecipient = {
  id: string;
  recipient_id: string | null;
  recipient_type: string | null;
  delivery_status: string | null;
};

export function isPaidCommunicationChannel(channel: string): boolean {
  const normalized = canonicalCommunicationChannel(channel);
  return normalized === 'sms' || normalized === 'whatsapp';
}

/**
 * Consume the one-use authority minted by the locked claim transaction.
 * The generic fan-out helper cannot manufacture this permit, so calling it
 * directly can never reach a paid provider.
 */
export function consumePaidCommunicationDispatchPermit(
  permit: PaidCommunicationDispatchPermit | undefined,
  tenantId: string,
  communication: DispatchCommunication,
): permit is PaidCommunicationDispatchPermit {
  if (!permit || !paidDispatchPermits.delete(permit)) return false;
  return (
    permit.tenantId === tenantId &&
    permit.communicationId === communication.id &&
    permit.channel === canonicalCommunicationChannel(communication.type) &&
    Number.isInteger(permit.recipientCount) &&
    permit.recipientCount > 0
  );
}

/**
 * INV-AUTHZ-020: lock the exact owned DRAFT and bind policy plus reservations
 * to its durable recipient set before changing state. Recipient attachment
 * takes the same parent lock, so no recipient can enter between count and
 * claim; a competing send sees the post-claim state and cannot reserve twice.
 */
export async function claimCommunicationDispatch(
  prisma: PrismaService,
  tenantId: string,
  communicationId: string,
  actor: CommunicationActorContext,
): Promise<ClaimedCommunicationDispatch> {
  const claimed = await prisma.$transaction(async (tx) => {
    const actorSql = actor.organizationScope.tenantWide
      ? Prisma.empty
      : Prisma.sql`AND communication.sender_id = ${actor.userId}::uuid`;
    const rows = await tx.$queryRaw<LockedCommunication[]>(Prisma.sql`
      SELECT communication.id,
             communication.type,
             communication.subject,
             communication.body,
             communication.status
        FROM public.communications AS communication
       WHERE communication.id = ${communicationId}::uuid
         AND communication.tenant_id = ${tenantId}::uuid
         AND communication.status <> 'deleted'
         ${actorSql}
       FOR UPDATE OF communication
    `);
    const communication = rows[0];
    if (!communication) {
      throw new NotFoundException(`Communication ${communicationId} not found`);
    }
    if (communication.status !== 'draft') {
      throw new ConflictException(
        `Communication ${communicationId} cannot be sent from status '${communication.status}'`,
      );
    }

    const channel = canonicalCommunicationChannel(communication.type);
    let paidRecipientCount: number | undefined;
    if (channel === 'whatsapp') {
      // There is no pre-effect WhatsApp entitlement + atomic quota reservation
      // equivalent to reserveSmsDispatch. Never substitute post-send metering.
      // FR-021: no WhatsApp provider is approved; both adapters refuse.
      await whatsAppDispatchAdapterFor(process.env).dispatch({
        tenantId,
        communicationId,
        accountId: null,
        recipientCount: 0,
      });
      // Refused whatever an adapter answers: nothing here reserves quota.
      throw whatsAppDispatchDisabledError();
    }
    if (channel === 'sms') {
      if ((communication.body?.length ?? 0) > SAVED_SMS_MESSAGE_LIMIT) {
        throw new BadRequestException(
          `SMS messages cannot exceed ${SAVED_SMS_MESSAGE_LIMIT} characters`,
        );
      }
      paidRecipientCount = await governSmsDraft(
        tx,
        tenantId,
        communicationId,
        actor,
      );
    }

    const stateClaim = await tx.communications.updateMany({
      where: {
        id: communicationId,
        tenant_id: tenantId,
        status: 'draft',
        ...(actor.organizationScope.tenantWide
          ? {}
          : { sender_id: actor.userId }),
      },
      data: { status: 'queued', updated_at: new Date() },
    });
    if (stateClaim.count !== 1) {
      throw new ConflictException('Communication state changed');
    }
    return { communication, paidRecipientCount };
  });

  const communication: DispatchCommunication = {
    id: claimed.communication.id,
    type: canonicalCommunicationChannel(claimed.communication.type),
    subject: claimed.communication.subject,
    body: claimed.communication.body,
  };
  if (claimed.paidRecipientCount == null) return { communication };

  const paidPermit = Object.freeze({
    tenantId,
    communicationId,
    channel: 'sms' as const,
    recipientCount: claimed.paidRecipientCount,
  });
  paidDispatchPermits.add(paidPermit);
  return { communication, paidPermit };
}

async function governSmsDraft(
  tx: Prisma.TransactionClient,
  tenantId: string,
  communicationId: string,
  actor: CommunicationActorContext,
): Promise<number> {
  const paidRoleRows = roleRowsAuthorizingCapabilities(
    actor.authorizedRoleRows ?? [],
    SMS_ROUTE_ROLES,
  );
  if (paidRoleRows.length === 0) {
    throw new ForbiddenException('SMS draft dispatch is not permitted');
  }

  const recipients = await tx.communication_recipients.findMany({
    where: { tenant_id: tenantId, communication_id: communicationId },
    select: {
      id: true,
      recipient_id: true,
      recipient_type: true,
      delivery_status: true,
    },
    orderBy: { id: 'asc' },
    take: SAVED_SMS_RECIPIENT_LIMIT + 1,
  });
  if (recipients.length >= SAVED_SMS_RECIPIENT_LIMIT + 1) {
    throw new BadRequestException(
      `SMS communications cannot exceed ${SAVED_SMS_RECIPIENT_LIMIT} recipients`,
    );
  }
  const recipientCount = recipients.length;
  if (recipientCount === 0) {
    throw new BadRequestException('SMS communication has no recipients');
  }
  if (recipients.some((recipient) => recipient.delivery_status !== 'pending')) {
    throw new ConflictException(
      'SMS communication recipients are not in a dispatchable state',
    );
  }

  const recipientItems = recipientsToItems(recipients);
  if (!recipientItems) {
    throw new NotFoundException(
      'One or more communication recipients are unavailable',
    );
  }
  const tenantMatrixRows = await tx.communication_role_permissions.findMany({
    // INV-TRUTH-004 / INV-AUTHZ-027: fetch the complete tenant matrix, then use
    // the shared channel equivalence so legacy whitespace cannot evade paid
    // dispatch governance.
    where: { tenant_id: tenantId },
    select: {
      role: true,
      channel: true,
      can_send: true,
      can_broadcast: true,
      requires_approval: true,
      daily_limit: true,
    },
    // prisma-scan-allow-unbounded: legacy channel spelling is canonicalized
    // after the tenant-scoped read, so every matrix row must be considered.
  });
  const matrixRows = communicationMatrixRowsForChannel(tenantMatrixRows, 'sms');
  const audience = recipientCount > 1 ? 'broadcast' : 'send';
  const dailyLimit = await resolveSmsRecipientPolicy(
    tx,
    tenantId,
    recipientItems,
    paidRoleRows,
    matrixRows,
    audience,
  );
  let dailyClaimed = false;
  try {
    dailyClaimed = await claimCommDailySlot(tx, {
      tenantId,
      userId: actor.userId,
      channel: 'sms',
      limit: dailyLimit,
      slotCount: recipientCount,
    });
  } catch {
    throw new ServiceUnavailableException(
      'Unable to verify the SMS communication limit',
    );
  }
  if (!dailyClaimed) {
    throw new HttpException(
      `Your daily SMS communication limit (${dailyLimit}) has been reached`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  const context: SmsDispatchContext = {
    reservationKey: `communication:${communicationId}`,
    channel: 'sms',
    audience,
    actorId: actor.userId,
    actorKind: 'route',
    permissionVerified: true,
    throttleClaimed: true,
  };
  let reservation;
  try {
    reservation = await reserveSmsDispatch(
      tx,
      tenantId,
      recipientCount,
      context,
    );
  } catch {
    throw new ServiceUnavailableException(
      'Unable to verify SMS entitlement and quota',
    );
  }
  if (reservation.allowed) return recipientCount;
  if (reservation.reason === 'SMS_NOT_ENTITLED') {
    throw new ForbiddenException('SMS is not included in this tenant plan');
  }
  if (reservation.reason === 'SMS_QUOTA_EXCEEDED') {
    throw new HttpException(
      'The tenant SMS quota has been reached',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
  throw new ServiceUnavailableException('SMS governance is unavailable');
}

/**
 * INV-TENANCY-002: Keep each role's permission row paired with only the schools
 * carried by that same canonical role. A permissive PRINCIPAL@B row must not
 * donate its grant, approval waiver, or cap to an ADMIN@A recipient.
 */
async function resolveSmsRecipientPolicy(
  tx: Prisma.TransactionClient,
  tenantId: string,
  recipients: RecipientItemDto[],
  paidRoleRows: readonly ActorRoleRow[],
  matrixRows: Parameters<typeof evaluateCommSendPermission>[0],
  audience: 'send' | 'broadcast',
): Promise<number> {
  const rowsByRole = new Map<string, ActorRoleRow[]>();
  for (const row of paidRoleRows) {
    const role = normalizeRole(row.role);
    if (!role) continue;
    rowsByRole.set(role, [...(rowsByRole.get(role) ?? []), row]);
  }

  const coverage = await Promise.all(
    [...rowsByRole].map(async ([role, rows]) => ({
      verdict: evaluateCommSendPermission(matrixRows, [role], audience),
      authorized: await authorizedCommunicationRecipientKeys(
        tx,
        tenantId,
        recipients,
        scopeFromRoleRows(rows),
      ),
    })),
  );

  // Preserve resource opacity: policy may branch only after every opaque
  // recipient is proven through at least one paid-role relationship.
  if (
    recipients.some(
      (recipient) =>
        !coverage.some(({ authorized }) =>
          isAuthorizedCommunicationRecipient(authorized, recipient),
        ),
    )
  ) {
    throw new NotFoundException(
      'One or more communication recipients are unavailable',
    );
  }

  let hasDeniedRecipient = false;
  let hasApprovalOnlyRecipient = false;
  const recipientLimits: number[] = [];
  for (const recipient of recipients) {
    const applicable = coverage.filter(({ authorized }) =>
      isAuthorizedCommunicationRecipient(authorized, recipient),
    );
    const immediate = applicable.filter(
      ({ verdict }) => verdict.allowed && verdict.requiresApproval !== true,
    );
    if (immediate.length === 0) {
      if (
        applicable.some(
          ({ verdict }) => verdict.allowed && verdict.requiresApproval === true,
        )
      ) {
        hasApprovalOnlyRecipient = true;
      } else {
        hasDeniedRecipient = true;
      }
      continue;
    }

    // Role privileges remain a union only among roles that can actually reach
    // this recipient. Across recipients, the strictest applicable best cap wins
    // because the canonical daily ledger is per actor+channel, not per school.
    const bestLimit = immediate.some(
      ({ verdict }) => verdict.dailyLimit == null,
    )
      ? SMS_SYSTEM_DAILY_LIMIT
      : Math.max(
          ...immediate.map(({ verdict }) => verdict.dailyLimit as number),
        );
    recipientLimits.push(Math.min(SMS_SYSTEM_DAILY_LIMIT, bestLimit));
  }

  if (hasDeniedRecipient) {
    throw new ForbiddenException('SMS draft dispatch is not permitted');
  }
  if (hasApprovalOnlyRecipient) {
    throw new ForbiddenException(
      'This communication requires approval before it can be dispatched',
    );
  }
  return Math.min(...recipientLimits);
}

function recipientsToItems(
  recipients: LockedRecipient[],
): RecipientItemDto[] | null {
  const validTypes = new Set<string>(Object.values(RecipientType));
  if (
    recipients.some(
      (recipient) =>
        !recipient.recipient_id ||
        !recipient.recipient_type ||
        !validTypes.has(recipient.recipient_type),
    )
  ) {
    return null;
  }
  return recipients.map((recipient) => ({
    recipient_id: recipient.recipient_id as string,
    recipient_type: recipient.recipient_type as RecipientType,
  }));
}
