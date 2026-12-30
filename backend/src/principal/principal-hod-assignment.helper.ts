import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { endTenantAssuranceInTransaction } from '../security/factor-removal-revocation.helper';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';

const HOD_ROLES = ['hod', 'hod_tvet'];
const ACTIVE_EMPLOYMENT = ['active', 'probation', 'on_leave'];

interface LockedDepartment {
  id: string;
  name: string;
  organization_id: string | null;
  school_id: string | null;
  head_of_department_id: string | null;
}

interface LockedStaff {
  id: string;
  user_id: string;
}

interface AssignPrincipalHodParams {
  tenantId: string;
  departmentId: string;
  userId: string;
  actorUserId: string;
  actorScope: ActorOrganizationScope;
  localDate: string;
  reason?: string;
}

function previousDate(date: Date): Date {
  const prior = new Date(date);
  prior.setUTCDate(prior.getUTCDate() - 1);
  return prior;
}

async function ensureHodRole(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  organizationId: string | null,
) {
  const role = await tx.user_roles.findFirst({
    where: {
      tenant_id: tenantId,
      user_id: userId,
      role: { in: HOD_ROLES },
      ...(organizationId == null
        ? { organization_id: null }
        : {
            OR: [
              { organization_id: organizationId },
              { organization_id: null },
            ],
          }),
    },
    select: { id: true },
  });
  if (!role) {
    await tx.user_roles.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        organization_id: organizationId,
        role: 'hod',
      },
    });
  }
}

async function retireUnscopedHodRole(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  organizationId: string | null,
) {
  const staff = await tx.staff.findFirst({
    where: { tenant_id: tenantId, user_id: userId, deleted_at: null },
    select: { id: true },
  });
  const [openAssignments, headedDepartments] = await Promise.all([
    tx.hod_assignments.count({
      where: {
        tenant_id: tenantId,
        user_id: userId,
        end_date: null,
        OR: [{ is_acting: false }, { is_acting: null }],
      },
    }),
    staff
      ? tx.departments.count({
          where: { tenant_id: tenantId, head_of_department_id: staff.id },
        })
      : 0,
  ]);
  if (openAssignments || headedDepartments) return;

  const removed = await tx.user_roles.deleteMany({
    where: {
      tenant_id: tenantId,
      user_id: userId,
      role: { in: HOD_ROLES },
      ...(organizationId
        ? {
            OR: [
              { organization_id: organizationId },
              { organization_id: null },
            ],
          }
        : {}),
    },
  });
  // Feature 42 FR-016: role removal ends the tenant-scope assurance.
  if (removed.count > 0) {
    await endTenantAssuranceInTransaction(tx, { userId, tenantId });
  }
  if (removed.count > 0) {
    // FR-003: the retired HOD role stops authorizing at the next request.
    await bumpPrincipalAuthority(tx, {
      tenantId,
      principalId: userId,
      reason: 'ASSIGNMENT',
      actorUserId: null,
    });
  }
}

export async function assignPrincipalHod(
  prisma: PrismaService,
  params: AssignPrincipalHodParams,
) {
  const startDate = new Date(`${params.localDate}T00:00:00.000Z`);

  return prisma.$transaction(async (tx) => {
    const departments = await tx.$queryRaw<LockedDepartment[]>(Prisma.sql`
      SELECT id, name, organization_id, school_id, head_of_department_id
      FROM public.departments
      WHERE id = ${params.departmentId}::uuid
        AND tenant_id = ${params.tenantId}::uuid
      FOR UPDATE
    `);
    const department = departments[0];
    if (!department) throw new NotFoundException('Department not found');
    const organizationId =
      department.organization_id ?? department.school_id ?? null;
    if (!organizationId) {
      throw new ForbiddenException(
        'Department organization scope is unavailable',
      );
    }
    assertScopeCoversOrganization(
      params.actorScope,
      organizationId,
      'the department school',
    );

    const staffRows = await tx.$queryRaw<LockedStaff[]>(Prisma.sql`
      SELECT id, user_id
      FROM public.staff
      WHERE tenant_id = ${params.tenantId}::uuid
        AND user_id = ${params.userId}::uuid
        AND deleted_at IS NULL
        AND employment_status IN (${Prisma.join(ACTIVE_EMPLOYMENT)})
        AND (${organizationId}::uuid IS NULL OR organization_id = ${organizationId}::uuid)
      FOR UPDATE
    `);
    const targetStaff = staffRows[0];
    if (!targetStaff) {
      throw new NotFoundException(
        'Active staff member not found in department organization',
      );
    }

    const openAssignment = await tx.hod_assignments.findFirst({
      where: {
        tenant_id: params.tenantId,
        department_id: department.id,
        end_date: null,
        OR: [{ is_acting: false }, { is_acting: null }],
      },
      select: { id: true, user_id: true, start_date: true },
    });
    await ensureHodRole(tx, params.tenantId, params.userId, organizationId);
    if (
      department.head_of_department_id === targetStaff.id &&
      openAssignment?.user_id === params.userId
    ) {
      return openAssignment;
    }

    const previousUsers = new Set<string>();
    if (openAssignment && openAssignment.user_id !== params.userId) {
      previousUsers.add(openAssignment.user_id);
      await tx.hod_assignments.updateMany({
        where: {
          tenant_id: params.tenantId,
          department_id: department.id,
          end_date: null,
          OR: [{ is_acting: false }, { is_acting: null }],
        },
        data: { end_date: previousDate(startDate), updated_at: new Date() },
      });
    }
    if (
      department.head_of_department_id &&
      department.head_of_department_id !== targetStaff.id
    ) {
      const priorStaff = await tx.staff.findFirst({
        where: {
          id: department.head_of_department_id,
          tenant_id: params.tenantId,
        },
        select: { user_id: true },
      });
      if (priorStaff?.user_id) previousUsers.add(priorStaff.user_id);
    }

    const assignment =
      openAssignment?.user_id === params.userId
        ? openAssignment
        : await tx.hod_assignments.upsert({
            where: {
              department_id_user_id_start_date: {
                department_id: department.id,
                user_id: params.userId,
                start_date: startDate,
              },
            },
            create: {
              tenant_id: params.tenantId,
              department_id: department.id,
              user_id: params.userId,
              start_date: startDate,
              is_acting: false,
            },
            update: {
              end_date: null,
              is_acting: false,
              updated_at: new Date(),
            },
            select: { id: true, user_id: true, start_date: true },
          });

    const changed = await tx.departments.updateMany({
      where: { id: department.id, tenant_id: params.tenantId },
      data: { head_of_department_id: targetStaff.id, updated_at: new Date() },
    });
    if (changed.count !== 1)
      throw new NotFoundException('Department not found');

    for (const previousUserId of previousUsers) {
      await retireUnscopedHodRole(
        tx,
        params.tenantId,
        previousUserId,
        organizationId,
      );
    }

    await tx.audit_logs.create({
      data: {
        tenant_id: params.tenantId,
        user_id: params.actorUserId,
        action: 'UPDATE',
        resource_type: 'department_hod_assignment',
        resource_id: department.id,
        status: 'success',
        changes: {
          previous_user_ids: [...previousUsers],
          assigned_user_id: params.userId,
          assigned_staff_id: targetStaff.id,
          reason: params.reason ?? null,
        },
      },
    });
    await tx.notifications.create({
      data: {
        tenant_id: params.tenantId,
        recipient_id: params.userId,
        subject: 'Head of Department assignment',
        body: `You have been assigned as Head of ${department.name}.`,
        type: 'hod_assignment',
        channel: 'in_app',
        status: 'pending',
        link_url: '/hod',
        metadata: { department_id: department.id },
      },
    });
    return assignment;
  });
}
