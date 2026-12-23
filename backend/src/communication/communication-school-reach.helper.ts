import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import {
  authorizedCommunicationRecipientKeys,
  isAuthorizedCommunicationRecipient,
  type CommunicationRecipientAuthorizationClient,
} from './communication-recipient-authorization.helper';
import { RecipientType } from './dto/communications.dto';
import { COMM_CAPABILITY_NOT_GRANTED } from './outbox/comm-capability-grants';

/** The school-bearing record kinds a person may be reached through. */
const KINDS = [
  RecipientType.STUDENT,
  RecipientType.STAFF,
  RecipientType.PARENT,
];

/** A draft or message with more recipients than this is refused, not checked. */
const RECIPIENT_BOUND = 1000;

export type CommunicationReachClient =
  CommunicationRecipientAuthorizationClient &
    Pick<PrismaService, 'communication_recipients' | 'message_recipients'>;

const text = (value: unknown): string[] =>
  typeof value === 'string' && value ? [value] : [];

function bounded(rows: { recipient_id: string | null }[]): string[] {
  if (rows.length > RECIPIENT_BOUND)
    throw new NotFoundException('One or more recipients not found');
  return rows.flatMap((row) => text(row.recipient_id));
}

/** What a send request names: the people, a student, or a stored draft. */
export interface CommunicationSendTarget {
  body?: Record<string, unknown>;
  draftId?: unknown;
  messageId?: unknown;
}

/**
 * Feature 30 FR-073: every person a send request reaches, read from what the
 * request names and from the stored draft or message, is at the granted
 * school. The actor may always reach themselves.
 */
export async function assertSendStaysAtSchool(
  prisma: CommunicationReachClient,
  tenantId: string,
  schoolId: string | null,
  actorId: string,
  target: CommunicationSendTarget,
): Promise<void> {
  if (!schoolId) throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
  const body = target.body ?? {};
  const studentId = text(body.studentId)[0];
  if (studentId) {
    const student = await prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: tenantId,
        organization_id: schoolId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!student)
      throw new ForbiddenException('Student not found in your school');
  }
  const draftId = text(target.draftId)[0];
  const messageId = text(target.messageId)[0];
  const stored = [
    ...(draftId
      ? bounded(
          await prisma.communication_recipients.findMany({
            where: { tenant_id: tenantId, communication_id: draftId },
            select: { recipient_id: true },
            take: RECIPIENT_BOUND + 1,
          }),
        )
      : []),
    ...(messageId
      ? bounded(
          await prisma.message_recipients.findMany({
            where: { tenant_id: tenantId, message_id: messageId },
            select: { recipient_id: true },
            take: RECIPIENT_BOUND + 1,
          }),
        )
      : []),
  ];
  const named = [
    ...(Array.isArray(body.recipients) ? body.recipients.flatMap(text) : []),
    ...text(body.recipient_id),
    ...text(body.user_id),
    ...stored,
  ].filter((id) => id.toLowerCase() !== actorId.toLowerCase());
  // The guard runs before validation: a malformed id is no known person.
  if (named.some((id) => !isUUID(id)))
    throw new NotFoundException('One or more recipients not found');
  await assertRecipientsAtSchool(prisma, tenantId, schoolId, named);
}

/**
 * Feature 30 FR-073: a send granted at one school reaches only that school.
 * `schoolId` is the one the send guard asked the grant source about, never a
 * value of the request body. Every person must be a student, staff member or
 * guardian of it; one outside refuses the whole send, with the same answer as
 * an unknown person.
 */
export async function assertRecipientsAtSchool(
  prisma: CommunicationRecipientAuthorizationClient,
  tenantId: string,
  schoolId: string | null,
  userIds: readonly string[],
): Promise<void> {
  if (!schoolId) throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return;
  const reachable = await authorizedCommunicationRecipientKeys(
    prisma,
    tenantId,
    ids.flatMap((recipient_id) =>
      KINDS.map((recipient_type) => ({ recipient_type, recipient_id })),
    ),
    { tenantWide: false, organizationIds: [schoolId] },
  );
  const outside = ids.some(
    (recipient_id) =>
      !KINDS.some((recipient_type) =>
        isAuthorizedCommunicationRecipient(reachable, {
          recipient_type,
          recipient_id,
        }),
      ),
  );
  if (outside)
    throw new NotFoundException('One or more recipients not found');
}
