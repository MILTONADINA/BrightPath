import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitPracticeTestResultDto } from './dto/exam-timetable-slots.dto';
import { assertStudentInTenant } from '../counseling/counseling.helpers';

/**
 * PracticeTestResultsService — persist a student's practice-test attempt.
 * Tenant comes from the caller JWT subject; the student is verified to belong
 * to that tenant before the result row is written.
 */
@Injectable()
export class PracticeTestResultsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException('No tenant resolved for caller');
    }
    return profile.tenant_id;
  }

  async submit(userId: string, dto: SubmitPracticeTestResultDto) {
    const tenantId = await this.resolveTenant(userId);

    // Canonical guard: filters deleted_at:null so a withdrawn/soft-deleted
    // student cannot have practice-test results attributed to it, and yields a
    // uniform 404 for both missing and foreign ids (no cross-tenant oracle).
    await assertStudentInTenant(this.prisma, tenantId, dto.studentId);

    return this.prisma.practice_test_results.create({
      data: {
        tenant_id: tenantId,
        exam_type: dto.examType,
        student_id: dto.studentId,
        module_id: dto.moduleId ?? null,
        // @db.Decimal(5,2): Prisma accepts a JS number for Decimal columns.
        score: dto.score,
        time_spent_minutes: dto.timeSpentMinutes ?? null,
        submitted_at: new Date(),
      },
    });
  }
}
