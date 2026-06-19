import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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

    return this.prisma.household_students.create({
      data: {
        tenant_id: tenantId,
        household_id: householdId,
        student_id: studentId,
      },
    });
  }
}
