import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { PrismaService } from '../prisma/prisma.service';
import {
  TRANSPORT_ASSIGNMENT_READ_ROLES,
  TRANSPORT_WRITE_ROLES,
  resolveTransportOrganizationScope,
  transportOrganizationWhere,
} from './transport-read-organization-scope.helper';

export async function findStudentAssignmentsForActor(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  filters?: { routeId?: string; studentId?: string; active?: boolean },
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_ASSIGNMENT_READ_ROLES,
  );
  const where: Prisma.transport_assignmentsWhereInput = {
    tenant_id: tenantId,
    is_active: filters?.active ?? true,
    students: { deleted_at: null },
    transport_routes: transportOrganizationWhere(scope),
    ...(filters?.routeId ? { route_id: filters.routeId } : {}),
    ...(filters?.studentId ? { student_id: filters.studentId } : {}),
  };
  return prisma.transport_assignments.findMany({
    where,
    include: {
      students: { select: STUDENT_IDENTITY_SELECT },
      transport_routes: true,
      route_stops: true,
    },
    orderBy: { created_at: 'desc' },
    take: 100,
  });
}

export async function findStudentAssignmentForWrite(
  prisma: PrismaService,
  assignmentId: string,
  tenantId: string,
  actorUserId: string,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  const assignment = await prisma.transport_assignments.findFirst({
    where: {
      id: assignmentId,
      tenant_id: tenantId,
      transport_routes: transportOrganizationWhere(scope),
    },
  });
  if (!assignment) throw new NotFoundException('Assignment not found');
  return assignment;
}

export async function findDriverAssignmentForWrite(
  prisma: PrismaService,
  assignmentId: string,
  tenantId: string,
  actorUserId: string,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  const assignment = await prisma.driver_vehicle_assignments.findFirst({
    where: {
      id: assignmentId,
      tenant_id: tenantId,
      transport_vehicles: transportOrganizationWhere(scope),
    },
  });
  if (!assignment) throw new NotFoundException('Driver assignment not found');
  return assignment;
}
