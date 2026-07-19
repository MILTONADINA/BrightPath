import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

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

  async linkStudent(userId: string, householdId: string, studentId: string) {
    const tenantId = await this.resolveTenant(userId);

    const household = await this.prisma.households.findFirst({
      where: { id: householdId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!household) {
      throw new NotFoundException('Household not found');
    }

    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const existing = await this.prisma.household_students.findFirst({
      where: {
        tenant_id: tenantId,
        household_id: householdId,
        student_id: studentId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Student already linked to this household');
    }

    // The findFirst → create above is NON-atomic: two concurrent link POSTs
    // both read null before either commits, so both INSERT a second active row.
    // The partial-unique index household_students_active_unique on
    // (tenant_id, household_id, student_id) WHERE deleted_at IS NULL
    // (migration 20260719030000) enforces the natural key at the DB. On its
    // P2002 the loser re-reads and returns the winner's row idempotently.
    try {
      return await this.prisma.household_students.create({
        data: {
          tenant_id: tenantId,
          household_id: householdId,
          student_id: studentId,
        },
      });
    } catch (e) {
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
