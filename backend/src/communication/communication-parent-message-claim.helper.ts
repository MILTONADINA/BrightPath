import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import { resolveSchoolStaffRecipientIds } from './communication-school-staff-recipient.helper';

interface ParentMessageClaim {
  tenantId: string;
  parentId: string;
  organizationId: string;
  subject: string;
  body: string;
  staffRoles: readonly string[];
}

export interface ParentMessageClaimResult {
  messageId: string;
  recipientIds: string[];
  duplicate: boolean;
}

function parentMessageLockKey(claim: ParentMessageClaim): string {
  const digest = createHash('sha256')
    .update(
      JSON.stringify([
        claim.tenantId,
        claim.parentId,
        claim.subject,
        claim.body,
      ]),
    )
    .digest('hex');
  return `parent-school-message:${digest}`;
}

/** Atomically claim one recent parent→school message and its recipient fan-out. */
export async function claimParentSchoolMessage(
  prisma: PrismaService,
  submitted: ParentMessageClaim,
): Promise<ParentMessageClaimResult> {
  // feature-09 FR-025: the body is stored, deduplicated and locked on its
  // sanitized form, so a hostile variant cannot bypass the replay key.
  const claim = {
    ...submitted,
    body: sanitizeStoredRichContent(submitted.body),
  };
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${parentMessageLockKey(
          claim,
        )}, 0))`,
      );
      const existing = await tx.messages.findFirst({
        where: {
          tenant_id: claim.tenantId,
          sender_id: claim.parentId,
          subject: claim.subject,
          body: claim.body,
          sent_at: { gte: new Date(Date.now() - 30_000) },
        },
        select: { id: true },
      });
      if (existing) {
        return { messageId: existing.id, recipientIds: [], duplicate: true };
      }

      const recipientIds = await resolveSchoolStaffRecipientIds(
        tx as unknown as PrismaService,
        claim.tenantId,
        claim.organizationId,
        claim.staffRoles,
      );
      if (recipientIds.length === 0) {
        throw new BadRequestException(
          'No school staff are available to receive this message; please contact the school directly.',
        );
      }

      const message = await tx.messages.create({
        data: {
          tenant_id: claim.tenantId,
          sender_id: claim.parentId,
          subject: claim.subject,
          body: claim.body,
          sent_at: new Date(),
          message_recipients: {
            createMany: {
              data: recipientIds.map((recipient_id) => ({
                recipient_id,
                tenant_id: claim.tenantId,
              })),
            },
          },
        },
        select: { id: true },
      });
      return { messageId: message.id, recipientIds, duplicate: false };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
