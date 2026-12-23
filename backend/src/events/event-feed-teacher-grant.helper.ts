import { ForbiddenException } from '@nestjs/common';
import { loadTeacherAssignedCohortIds } from '../attendance/attendance-grant-cohort.helper';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  scopeCoversRecordOrganization,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  loadEventFeedRoleRows,
  ownHintStillReadable,
} from './event-feed-authorization.helper';
import {
  EVENT_TYPES,
  type EventFeedPrincipal,
  type EventFeedReader,
  type EventFeedRow,
} from './event-feed.types';

export interface EventFeedAuthority {
  /** The labelled caller's rows; empty on the grant path. */
  roleRows: readonly ActorRoleRow[];
  reader: EventFeedReader;
}

/**
 * Who may read the feed, re-read on every poll (FR-009). A labelled caller is
 * decided by its role rows, unchanged. FR-007: a caller they refuse is
 * admitted only by a current TEACHER grant, in that grant's schools; an
 * impersonated request never reads grants.
 */
export async function loadEventFeedAuthority(
  prisma: PrismaService,
  principal: EventFeedPrincipal,
): Promise<EventFeedAuthority> {
  try {
    const roleRows = await loadEventFeedRoleRows(prisma, principal);
    return { roleRows, reader: principal };
  } catch (error) {
    if (!(error instanceof ForbiddenException) || principal.impersonated) {
      throw error;
    }
    const grants = await schoolCapabilityGrants(prisma, {
      tenantId: principal.tenantId,
      principalId: principal.userId,
      capabilities: ['BP-ATTENDANCE-CAPTURE-001', 'BP-GRADE-DRAFT-001'],
    });
    const teaching = grants.filter((grant) => grant.role === 'teacher');
    if (teaching.length === 0) throw error;
    return {
      roleRows: [],
      reader: { ...principal, teacherSchools: grantSchools(teaching) },
    };
  }
}

/**
 * FR-007 grant path: the caller's own addressed hints, and register hints of
 * the classes it is assigned to in the granted schools. Every other entity
 * type, a legacy grade included, is denied.
 */
export async function authorizedTeacherGrantRows(
  prisma: PrismaService,
  reader: EventFeedReader & { teacherSchools: readonly string[] },
  rows: readonly EventFeedRow[],
): Promise<EventFeedRow[]> {
  const scope = {
    tenantWide: false,
    organizationIds: [...reader.teacherSchools],
  };
  const cohorts = new Set(
    rows.some((row) => row.entity_type === 'attendance_record')
      ? await loadTeacherAssignedCohortIds(
          prisma,
          reader.userId,
          reader.tenantId,
          scope.organizationIds,
        )
      : [],
  );
  const authorized: EventFeedRow[] = [];
  for (const event of rows) {
    if (
      event.tenant_id !== reader.tenantId ||
      !EVENT_TYPES.includes(event.event_type as (typeof EVENT_TYPES)[number]) ||
      (event.user_id !== null && event.user_id !== reader.userId) ||
      !scopeCoversRecordOrganization(scope, event.organization_id)
    ) {
      continue;
    }
    const readable =
      event.entity_type === 'attendance_record'
        ? await ownRegisterReadable(prisma, reader, scope, cohorts, event)
        : await ownHintStillReadable(prisma, reader, event);
    if (readable) authorized.push(event);
  }
  return authorized;
}

async function ownRegisterReadable(
  prisma: PrismaService,
  reader: EventFeedReader,
  scope: { organizationIds: string[] },
  cohorts: ReadonlySet<string>,
  event: EventFeedRow,
): Promise<boolean> {
  const record = await prisma.attendance_records.findFirst({
    where: { id: event.entity_id, tenant_id: reader.tenantId },
    select: { class_id: true },
  });
  if (!record || !cohorts.has(record.class_id)) return false;
  const schools = event.organization_id
    ? [event.organization_id]
    : scope.organizationIds;
  const own = await prisma.classes.findFirst({
    where: {
      id: record.class_id,
      tenant_id: reader.tenantId,
      organization_id: { in: schools },
    },
    select: { id: true },
  });
  return Boolean(own);
}
