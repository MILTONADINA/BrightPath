import { NotFoundException } from '@nestjs/common';
import { Prisma, type transport_incidents } from '@prisma/client';
import { isUUID } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { UserRole } from '../auth/roles.decorator';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRowsForCapabilities,
} from '../common/organization-scope.helper';
import { classifyIncident } from '../common/graph-transport-policy-helper';
import {
  type ReplayPayload,
  replayPayloadMatches,
} from './transport-replay-payload.helper';
import { transportOrganizationWhere } from './transport-read-organization-scope.helper';
import {
  TripAccess,
  auditTransport,
  resolveTripAccess,
  schoolScope,
} from './transport-access.helper';
import {
  TRANSPORT_OFFICER_ROLES,
  TRANSPORT_SCHEMA,
  intentConflict,
  isUniqueViolation,
  foreignIntent,
  TransportContext,
} from './transport-core.helper';
import { runTransportOperation } from './transport-custody-events.helper';

export interface IncidentInput {
  id: string;
  trip_id: string;
  kind: string;
  captured_at: string;
  summary?: string;
  student_id?: string;
  location_present?: boolean;
  stop_label?: string;
}
export interface EscalationInput {
  intent_id: string;
  authority_class: string;
  reason: string;
}

/** The report as stored: a report, never a finding; no text in the projection. */
export const incidentView = (row: transport_incidents) => {
  const report = classifyIncident({
    kind: row.kind,
    locationPresent: row.location_present,
    stopLabel: row.stop_label,
    studentId: null,
    summary: null,
  });
  return {
    id: row.id,
    tripId: row.trip_id,
    kind: report.kind,
    recordKind: report.recordKind,
    isFinding: report.isFinding,
    safetyStatus: report.safetyStatus,
    outboundContact: report.outboundContact,
    escalationState: row.escalation_state,
    location: report.location,
    capturedAt: row.captured_at,
  };
};

/** A prior report under this id is the same intent only for the same trip and school. */
export const incidentReplay = (
  prior: transport_incidents,
  access: TripAccess,
  expected: ReplayPayload,
) => {
  if (
    prior.trip_id !== access.trip.id ||
    prior.organization_id !== access.organizationId ||
    !replayPayloadMatches(prior, expected)
  ) {
    throw intentConflict();
  }
  return { incident: incidentView(prior), duplicate: true };
};

/**
 * FR-009/FR-010: store a REPORT with minimum location and child data. It is
 * not a finding or a confirmed safety status, and recording it never contacts
 * police or any external party. A replay returns the stored report.
 */
export function recordIncident(
  prisma: PrismaService,
  actor: TransportContext,
  dto: IncidentInput,
) {
  return runTransportOperation(prisma, actor, 'incident', (ctx) =>
    requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
      const access = await resolveTripAccess(prisma, ctx, dto.trip_id);
      const scope = schoolScope(ctx.tenantId, access.organizationId);
      const report = classifyIncident({
        kind: dto.kind,
        locationPresent: dto.location_present === true,
        stopLabel: dto.stop_label ?? null,
        studentId: dto.student_id ?? null,
        summary: dto.summary ?? null,
      });
      const expected: ReplayPayload = {
        kind: report.kind,
        student_id: report.studentId,
        summary: report.summary,
        location_present: report.location.present,
        stop_label: report.location.label,
        captured_at: new Date(dto.captured_at),
      };
      const prior = await prisma.transport_incidents.findFirst({
        where: { ...scope, id: dto.id },
      });
      if (prior) return incidentReplay(prior, access, expected);
      if (dto.student_id) {
        // A report may name only a learner who has a seat on THIS trip or
        // custody recorded on it; any other learner of the school is
        // indistinguishable from an unknown id.
        const seat = { ...scope, trip_id: access.trip.id };
        const [learner, assigned, custody] = await Promise.all([
          prisma.students.findFirst({
            where: { id: dto.student_id, ...scope, deleted_at: null },
            select: { id: true },
          }),
          prisma.transport_trip_assignments.findFirst({
            where: { ...seat, student_id: dto.student_id },
            select: { id: true },
          }),
          prisma.transport_custody_events.findFirst({
            where: { ...seat, student_id: dto.student_id },
            select: { id: true },
          }),
        ]);
        if (!learner || (!assigned && !custody)) {
          throw new NotFoundException('Student not found');
        }
      }
      try {
        const row = await prisma.$transaction(async (tx) => {
          const created = await tx.transport_incidents.create({
            data: {
              id: dto.id,
              ...scope,
              trip_id: access.trip.id,
              student_id: report.studentId,
              kind: report.kind,
              summary: report.summary,
              location_present: report.location.present,
              stop_label: report.location.label,
              escalation_state: report.escalationState,
              recorded_by: ctx.userId,
              captured_at: new Date(dto.captured_at),
            },
          });
          await auditTransport(
            tx,
            ctx,
            'transport.incident.recorded',
            { type: 'transport_incident', id: created.id },
            { trip_id: access.trip.id },
          );
          return created;
        });
        return { incident: incidentView(row), duplicate: false };
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // A concurrent twin won: answer from its row, under the same checks.
        const winner = await prisma.transport_incidents.findFirst({
          where: { ...scope, id: dto.id },
        });
        // No winner in this school: the id is held by another school.
        if (!winner) throw foreignIntent();
        return incidentReplay(winner, access, expected);
      }
    }),
  );
}

export const INCIDENT_LIST_SELECT = {
  id: true,
  trip_id: true,
  kind: true,
  escalation_state: true,
  location_present: true,
  stop_label: true,
  captured_at: true,
} satisfies Prisma.transport_incidentsSelect;

export const encodeCursor = (row: { id: string; captured_at: Date }) =>
  Buffer.from(
    JSON.stringify({ c: row.captured_at.toISOString(), i: row.id }),
  ).toString('base64url');

export function decodeCursor(
  raw?: string,
): { capturedAt: Date; id: string } | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf8'),
    );
    if (typeof value !== 'object' || value === null) return null;
    const c = 'c' in value ? value.c : undefined;
    const i = 'i' in value ? value.i : undefined;
    const capturedAt = new Date(typeof c === 'string' ? c : Number.NaN);
    return typeof i === 'string' &&
      isUUID(i) &&
      !Number.isNaN(capturedAt.getTime())
      ? { capturedAt, id: i }
      : null;
  } catch {
    return null;
  }
}

/** Minimum fields, no incident text; officers by school, drivers by their own reports. */
export async function listIncidents(
  prisma: PrismaService,
  actor: TransportContext,
  query: { limit?: number; after?: string } = {},
) {
  const { tenantId, userId } = actor;
  const roles = await resolveActorRoleRows(prisma, tenantId, userId);
  const officer = scopeFromRoleRowsForCapabilities(
    roles,
    TRANSPORT_OFFICER_ROLES,
  );
  const isOfficer = officer.tenantWide || officer.organizationIds.length > 0;
  const isDriver =
    roleRowsAuthorizingCapabilities(roles, [UserRole.DRIVER]).length > 0;
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  if (!isOfficer && !isDriver)
    return { data: [], meta: { limit, nextCursor: null } };
  const cursor = decodeCursor(query.after);
  // Both grants apply: an officer of one school who drives for another sees
  // that school's reports AND the reports they filed themselves.
  const grants: Prisma.transport_incidentsWhereInput[] = [
    ...(isOfficer ? [transportOrganizationWhere(officer)] : []),
    ...(isDriver ? [{ recorded_by: userId }] : []),
  ];
  const visibility: Prisma.transport_incidentsWhereInput =
    grants.length === 1 ? grants[0] : { AND: [{ OR: grants }] };
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const rows = await prisma.transport_incidents.findMany({
      where: {
        tenant_id: tenantId,
        ...visibility,
        ...(cursor && {
          OR: [
            { captured_at: { lt: cursor.capturedAt } },
            { captured_at: cursor.capturedAt, id: { lt: cursor.id } },
          ],
        }),
      },
      select: INCIDENT_LIST_SELECT,
      orderBy: [{ captured_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map((row) => ({
        id: row.id,
        tripId: row.trip_id,
        kind: row.kind,
        escalationState: row.escalation_state,
        location: { present: row.location_present, label: row.stop_label },
        capturedAt: row.captured_at,
      })),
      meta: {
        limit,
        nextCursor:
          rows.length > limit ? encodeCursor(page[page.length - 1]) : null,
      },
    };
  });
}
