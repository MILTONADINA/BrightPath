import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitPracticeTestResultDto } from './dto/exam-timetable-slots.dto';
import { assertStudentInSchoolScope } from '../counseling/counseling.helpers';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * PracticeTestResultsService — the learner must belong to the caller's tenant
 * AND schools (SEC-009); ParentChildGuard holds a STUDENT caller to self.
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

  async submit(
    userId: string,
    dto: SubmitPracticeTestResultDto,
    scope: ActorOrganizationScope,
  ) {
    const tenantId = await this.resolveTenant(userId);

    // Canonical guard: filters deleted_at:null so a withdrawn/soft-deleted
    // student cannot have practice-test results attributed to it, and yields a
    // uniform 404 for missing, foreign-tenant and sibling-school ids.
    await assertStudentInSchoolScope(
      this.prisma,
      tenantId,
      dto.studentId,
      scope,
    );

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
