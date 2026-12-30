import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { normalizeRole } from '../auth/app-roles';
import {
  resolveActorRoleRows,
  scopeCoversRecordOrganization,
  scopeFromRoleRows,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { attendanceClassReadWhere } from '../attendance/attendance-read-scope.helper';
import { assertStudentGradeAccess } from '../grades/grades-read-authorization.helper';
import { isLearnerOnly } from '../grades/grades-learner-visibility.helper';
import { mayAccessGroupMessage } from '../messages/conversation-group-window.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  EVENT_TYPES,
  type EventFeedPrincipal,
  type EventFeedRow,
} from './event-feed.types';

export async function loadEventFeedRoleRows(
  prisma: PrismaService,
  principal: EventFeedPrincipal,
): Promise<ActorRoleRow[]> {
  const rows = await resolveActorRoleRows(
    prisma,
    principal.tenantId,
    principal.userId,
  );
  const valid = rows.filter((row) => normalizeRole(row.role) !== null);
  if (!valid.length) {
    throw new ForbiddenException(
      'No active tenant role authorizes event access',
    );
  }
  return valid;
}

/**
 * Hints whose reader is the principal's own recipient or participant row, the
 * same for a labelled and a grant-only caller. Undefined for any other entity.
 */
export async function ownHintStillReadable(
  prisma: PrismaService,
  principal: EventFeedPrincipal,
  event: EventFeedRow,
): Promise<boolean | undefined> {
  if (event.entity_type === 'notification') {
    return Boolean(
      await prisma.notifications.findFirst({
        where: {
          id: event.entity_id,
          tenant_id: principal.tenantId,
          recipient_id: principal.userId,
          deleted_at: null,
        },
        select: { id: true },
      }),
    );
  }
  if (event.entity_type === 'message') {
    return Boolean(
      await prisma.message_recipients.findFirst({
        where: {
          tenant_id: principal.tenantId,
          message_id: event.entity_id,
          recipient_id: principal.userId,
          deleted_at: null,
          messages: { tenant_id: principal.tenantId },
        },
        select: { id: true },
      }),
    );
  }
  if (event.entity_type === 'conversation_message') {
    const visible = Boolean(
      await prisma.conversation_messages.findFirst({
        where: {
          id: event.entity_id,
          tenant_id: principal.tenantId,
          is_deleted: false,
          conversations: {
            tenant_id: principal.tenantId,
            conversation_participants: {
              some: {
                tenant_id: principal.tenantId,
                user_id: principal.userId,
                left_at: null,
              },
            },
          },
        },
        select: { id: true },
      }),
    );
    // FR-029: a group message sent before the member joined raises no hint.
    return (
      visible &&
      mayAccessGroupMessage(
        prisma,
        principal.tenantId,
        principal.userId,
        event.entity_id,
      )
    );
  }
  if (event.entity_type === 'conversation') {
    return Boolean(
      await prisma.conversation_participants.findFirst({
        where: {
          tenant_id: principal.tenantId,
          conversation_id: event.entity_id,
          user_id: principal.userId,
          left_at: null,
        },
        select: { id: true },
      }),
    );
  }
  return undefined;
}

async function currentEntityStillReadable(
  prisma: PrismaService,
  principal: EventFeedPrincipal,
  roleRows: readonly ActorRoleRow[],
  event: EventFeedRow,
): Promise<boolean> {
  const own = await ownHintStillReadable(prisma, principal, event);
  if (own !== undefined) return own;
  if (event.entity_type === 'attendance_record') {
    const record = await prisma.attendance_records.findFirst({
      where: { id: event.entity_id, tenant_id: principal.tenantId },
      select: { class_id: true },
    });
    if (!record) return false;
    return Boolean(
      await prisma.classes.findFirst({
        where: {
          ...(await attendanceClassReadWhere(
            prisma,
            principal.tenantId,
            principal.userId,
            [],
            roleRows,
          )),
          id: record.class_id,
          ...(event.organization_id
            ? { organization_id: event.organization_id }
            : {}),
        },
        select: { id: true },
      }),
    );
  }
  if (event.entity_type === 'grade') {
    // F-1 containment: `verified_at` is approval evidence only, so a
    // learner-only principal gets no legacy grade hint (feature 01 FR-014).
    if (isLearnerOnly(roleRows.map((row) => normalizeRole(row.role) ?? ''))) {
      return false;
    }
    const grade = await prisma.grades.findFirst({
      where: {
        id: event.entity_id,
        tenant_id: principal.tenantId,
        deleted_at: null,
        verified_at: { not: null },
      },
      select: { student_id: true },
    });
    if (!grade) return false;
    try {
      await assertStudentGradeAccess(
        prisma,
        principal.tenantId,
        grade.student_id,
        {
          userId: principal.userId,
          roles: roleRows.map((row) => row.role),
        },
      );
      return true;
    } catch (error) {
      if (
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        return false;
      }
      throw error;
    }
  }
  return false;
}

/**
 * Revalidate current role, organization, and object access for every hint.
 *
 * Feature 26 US-26.5 (BP-BLUEPRINT-0125-R02, BP-BLUEPRINT-0410): every poll on
 * every instance re-reads role rows (loadEventFeedRoleRows) and the current
 * resource relationship from the database; nothing here is cached in process,
 * and the stored `payload` is never consulted for authority. Session
 * revocation is re-checked per request by SupabaseStrategy (isSessionRevoked).
 * An entity type without a current-relationship resolver is denied.
 */
export async function authorizedEventRows(
  prisma: PrismaService,
  principal: EventFeedPrincipal,
  roleRows: readonly ActorRoleRow[],
  rows: readonly EventFeedRow[],
): Promise<EventFeedRow[]> {
  const scope = scopeFromRoleRows(roleRows);
  const authorized: EventFeedRow[] = [];
  for (const event of rows) {
    if (
      event.tenant_id !== principal.tenantId ||
      !EVENT_TYPES.includes(event.event_type as (typeof EVENT_TYPES)[number]) ||
      (event.user_id !== null && event.user_id !== principal.userId) ||
      !scopeCoversRecordOrganization(scope, event.organization_id)
    ) {
      continue;
    }
    if (await currentEntityStillReadable(prisma, principal, roleRows, event)) {
      authorized.push(event);
    }
  }
  return authorized;
}
