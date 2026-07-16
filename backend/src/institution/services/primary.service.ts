import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentInTenant } from '../../counseling/counseling.helpers';
import { computeSubjectExtremes } from './kcpe-stats.util';
import { STUDENT_IDENTITY_SELECT } from './student-identity-select';
import { assertModuleInTenant } from './secondary-university-idor-guard';
import { findExistingReadingAssessment } from './primary-reading-dedup.helper';
import { mapKcpeProgressFields } from './primary-progress-map.helper';
import { mapReadingAssessmentFields } from './primary-reading-map.helper';
import {
  NO_STUDENT_ID,
  resolveCallerStudentId,
  resolveProgressStudentId,
} from './primary-student-resolve.helper';

@Injectable()
export class PrimaryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllModules(userId: string, subject?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: { tenant_id: string; subject?: string } = {
      tenant_id: profile.tenant_id,
    };
    if (subject && subject !== 'All Subjects') where.subject = subject;

    // Embed the caller's OWN progress. Progress keys on students.id (not the
    // auth id in userId); a staff caller has no students row → sentinel yields
    // an empty embed rather than a wrong-key match.
    const sid = await resolveCallerStudentId(this.prisma, userId, profile.tenant_id); // prettier-ignore
    return this.prisma.kcpe_prep_modules.findMany({
      where,
      include: {
        kcpe_student_progress: { where: { student_id: sid ?? NO_STUDENT_ID } },
      },
      take: 100,
    });
  }

  async getProgress(userId: string, studentId?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: { tenant_id: string; student_id?: string } = {
      tenant_id: profile.tenant_id,
    };
    if (studentId) where.student_id = studentId;

    return this.prisma.kcpe_student_progress.findMany({
      where,
      include: {
        kcpe_prep_modules: true,
        students: { select: STUDENT_IDENTITY_SELECT },
      },
      take: 100,
    });
  }

  async updateProgress(
    userId: string,
    data: Record<string, unknown>,
    roles?: string[],
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Accept the DTO field (student_id/module_id) and legacy camelCase keys.
    const suppliedStudentId = (data.student_id ?? data.studentId) as
      string | undefined;
    const moduleId = (data.module_id ?? data.moduleId) as string;

    // Resolve the target students.id (supplied → guarded; omitted → caller's
    // own row), then cross-tenant FK-guard the module before the upsert.
    const studentId = await resolveProgressStudentId(this.prisma, userId, profile.tenant_id, suppliedStudentId, roles); // prettier-ignore
    await assertModuleInTenant(this.prisma, profile.tenant_id, moduleId);
    const fields = mapKcpeProgressFields(data);
    return this.prisma.kcpe_student_progress.upsert({
      where: { student_id_module_id: { student_id: studentId, module_id: moduleId } }, // prettier-ignore
      // Only bump attempts when (re)completing; toggling to in_progress must not.
      update: {
        score: fields.score,
        status: fields.status,
        completed_at: fields.completedAt,
        ...(fields.isComplete ? { attempts: { increment: 1 } } : {}),
      },
      create: {
        tenant_id: profile.tenant_id,
        student_id: studentId,
        module_id: moduleId,
        score: fields.score,
        status: fields.status,
        completed_at: fields.completedAt,
        attempts: fields.isComplete ? 1 : 0,
      },
    });
  }

  async getStats(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const totalModules = await this.prisma.kcpe_prep_modules.count({
      where: { tenant_id: profile.tenant_id },
    });
    const progress = await this.prisma.kcpe_student_progress.aggregate({
      where: { tenant_id: profile.tenant_id },
      _avg: { score: true },
      _count: true,
    });

    // Derive top/weakest subject from per-subject average scores over the FULL
    // set (no row cap) — GROUP BY module subject in SQL, then pick the
    // highest/lowest average. A capped findMany would rank an arbitrary sample.
    const subjectAverages = await this.prisma.$queryRaw<
      { subject: string; avg_score: number | null }[]
    >`
      SELECT m.subject AS subject, AVG(p.score) AS avg_score
      FROM kcpe_student_progress p
      JOIN kcpe_prep_modules m ON m.id = p.module_id
      WHERE p.tenant_id = ${profile.tenant_id}::uuid AND p.score IS NOT NULL
      GROUP BY m.subject
    `;
    const { topSubject, weakestSubject } =
      computeSubjectExtremes(subjectAverages);

    return {
      averageScore: Number(progress._avg.score || 0),
      modulesCompleted: progress._count,
      totalModules,
      topSubject,
      weakestSubject,
    };
  }

  async getReadingLevels(userId: string, _classId?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: { tenant_id: string } = { tenant_id: profile.tenant_id };
    // classId filtering skipped for now as it requires complex enrollment join.

    return this.prisma.reading_levels.findMany({
      where,
      include: { students: { select: STUDENT_IDENTITY_SELECT } },
      orderBy: { assessment_date: 'desc' },
      take: 100,
    });
  }

  async recordReadingAssessment(userId: string, data: Record<string, unknown>) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Accept both the DTO field (student_id) and the legacy camelCase key.
    const studentId = (data.student_id ?? data.studentId) as string;
    // Cross-tenant FK guard: body student_id is client-supplied and Prisma
    // bypasses RLS, so confirm it is the caller's before the write — otherwise
    // getReadingLevels's include:{students:{profiles}} leaks that tenant's PII.
    await assertStudentInTenant(this.prisma, profile.tenant_id, studentId);

    // Map DTO field names onto columns (guards Invalid Date).
    const f = mapReadingAssessmentFields(data);
    // R92 idempotency: dedup on (tenant, student, date) so a replay yields one row.
    const existing = await findExistingReadingAssessment(this.prisma, profile.tenant_id, studentId, f.assessmentDate); // prettier-ignore
    if (existing) return existing;
    // assessed_by is derived server-side (never client-supplied).
    const staff = await this.prisma.staff.findFirst({ where: { user_id: userId } }); // prettier-ignore
    return this.prisma.reading_levels.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: studentId,
        assessment_date: f.assessmentDate,
        reading_level: f.readingLevel,
        fluency_wpm: f.fluencyWpm,
        accuracy_percent: f.accuracyPercent,
        comprehension_score: f.comprehensionScore,
        notes: f.notes,
        // assessed_by is a staff FK — null when the caller has no staff row
        // (userId is a profiles.id and would violate the FK).
        assessed_by: staff?.id ?? null,
      },
    });
  }
}
