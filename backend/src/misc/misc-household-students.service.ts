import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';

/**
 * Join table linking a student to a fee household (household_students).
 * Both the household and the student must belong to the caller's tenant.
 */
@Injectable()
export class MiscHouseholdStudentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  async linkStudent(
    userId: string,
    householdId: string,
    studentId: string,
    organizationScope: ActorOrganizationScope | undefined,
  ) {
    if (!organizationScope) {
      throw new ForbiddenException('Household organization scope is required');
    }
    const scope = organizationScope;
    const tenantId = await this.resolveTenant(userId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Serialize every cooperative membership mutation on the household.
        // The authority snapshot and INSERT therefore cannot be separated by
        // another request adding a school the actor does not cover.
        const household = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id
          FROM households
          WHERE id = ${householdId}::uuid
            AND tenant_id = ${tenantId}::uuid
          FOR UPDATE
        `);
        if (!household[0]) throw new NotFoundException('Household not found');

        // INV-TENANCY-039 (AZ-036): the caller's school scope is in the
        // learner predicate, so a learner of a school the caller does not
        // cover is indistinguishable from a missing or withdrawn one (404).
        const student = await tx.students.findFirst({
          where: {
            id: studentId,
            tenant_id: tenantId,
            deleted_at: null,
            ...(scope.tenantWide
              ? {}
              : { organization_id: { in: scope.organizationIds } }),
          },
          select: { id: true, organization_id: true },
        });
        if (!student) throw new NotFoundException('Student not found');

        const linked = await tx.$queryRaw<
          Array<{ organization_id: string | null }>
        >(Prisma.sql`
          SELECT DISTINCT s.organization_id
          FROM household_students hs
          LEFT JOIN students s
            ON s.id = hs.student_id
           AND s.tenant_id = ${tenantId}::uuid
           AND s.deleted_at IS NULL
          WHERE hs.tenant_id = ${tenantId}::uuid
            AND hs.household_id = ${householdId}::uuid
            AND hs.deleted_at IS NULL
        `);
        const requiredOrganizations = new Set<string>([
          student.organization_id,
        ]);
        for (const row of linked) {
          if (!row.organization_id) {
            throw new ForbiddenException(
              'Household organization authority cannot be established',
            );
          }
          requiredOrganizations.add(row.organization_id);
        }
        if (
          [...requiredOrganizations].some(
            (organizationId) => !scopeCoversOrganization(scope, organizationId),
          )
        ) {
          throw new ForbiddenException(
            'Finance authority is required for every household school',
          );
        }

        const existing = await tx.household_students.findFirst({
          where: {
            tenant_id: tenantId,
            household_id: householdId,
            student_id: studentId,
            deleted_at: null,
          },
          select: { id: true },
        });
        if (existing) {
          throw new ConflictException(
            'Student already linked to this household',
          );
        }

        return tx.household_students.create({
          data: {
            tenant_id: tenantId,
            household_id: householdId,
            student_id: studentId,
          },
        });
      });
    } catch (e) {
      // The partial unique index on active membership is the final duplicate
      // race backstop. The failed transaction has rolled back before this
      // root-client re-read, so the winner can be returned idempotently.
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const winner = await this.prisma.household_students.findFirst({
          where: {
            tenant_id: tenantId,
            household_id: householdId,
            student_id: studentId,
            deleted_at: null,
          },
        });
        if (winner) return winner;
      }
      throw e;
    }
  }
}
