import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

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

    return this.prisma.kcpe_prep_modules.findMany({
      where,
      include: {
        kcpe_student_progress: {
          where: { student_id: userId }, // If student, show ONLY their progress? Or show avg?
          // For now, let's just return modules.
          // The frontend calls fetchKCPEPrepModules and might expect progress embedded?
          // Looking at frontend: it merges `progress` separately or embedded.
        },
      },
      take: 100,
    });
  }

  async getProgress(userId: string, studentId?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const _targetStudentId = studentId || (profile.school_id ? null : userId); // Logic check needed: is user a student?
    // Simplified:
    const where: { tenant_id: string; student_id?: string } = {
      tenant_id: profile.tenant_id,
    };
    if (studentId) where.student_id = studentId;

    return this.prisma.kcpe_student_progress.findMany({
      where,
      include: {
        kcpe_prep_modules: true,
        students: { include: { profiles: true } },
      },
      take: 100,
    });
  }

  async updateProgress(userId: string, data: Record<string, unknown>) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Upsert progress
    const studentId = (data.studentId as string) || userId;
    const moduleId = data.moduleId as string;
    const score = data.score as number;

    return this.prisma.kcpe_student_progress.upsert({
      where: {
        student_id_module_id: {
          student_id: studentId,
          module_id: moduleId,
        },
      },
      update: {
        score: score,
        completed_at: new Date(),
        attempts: { increment: 1 },
        status: 'completed',
      },
      create: {
        tenant_id: profile.tenant_id,
        student_id: studentId,
        module_id: moduleId,
        score: score,
        attempts: 1,
        status: 'completed',
        completed_at: new Date(),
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

    // Calculate simple average score from progress
    const progress = await this.prisma.kcpe_student_progress.aggregate({
      where: { tenant_id: profile.tenant_id },
      _avg: { score: true },
      _count: true,
    });

    // Derive top/weakest subject from real per-subject average scores, by
    // joining progress rows to their module's subject. No backing data → null.
    const { topSubject, weakestSubject } = await this.computeSubjectExtremes(
      profile.tenant_id,
    );

    return {
      averageScore: Number(progress._avg.score || 0),
      modulesCompleted: progress._count,
      totalModules,
      topSubject,
      weakestSubject,
    };
  }

  /**
   * Group KCPE progress by module subject and rank by average score.
   * Returns null for both when there is no scored progress to rank.
   */
  private async computeSubjectExtremes(tenantId: string): Promise<{
    topSubject: string | null;
    weakestSubject: string | null;
  }> {
    const rows = await this.prisma.kcpe_student_progress.findMany({
      where: { tenant_id: tenantId, score: { not: null } },
      select: { score: true, kcpe_prep_modules: { select: { subject: true } } },
      take: 1000,
    });

    const totals = new Map<string, { sum: number; count: number }>();
    for (const r of rows) {
      const subject = r.kcpe_prep_modules?.subject;
      if (!subject) continue;
      const entry = totals.get(subject) ?? { sum: 0, count: 0 };
      entry.sum += Number(r.score) || 0;
      entry.count += 1;
      totals.set(subject, entry);
    }

    if (totals.size === 0) {
      return { topSubject: null, weakestSubject: null };
    }

    let topSubject: string | null = null;
    let weakestSubject: string | null = null;
    let topAvg = -Infinity;
    let weakestAvg = Infinity;
    for (const [subject, { sum, count }] of totals) {
      const avg = sum / count;
      if (avg > topAvg) {
        topAvg = avg;
        topSubject = subject;
      }
      if (avg < weakestAvg) {
        weakestAvg = avg;
        weakestSubject = subject;
      }
    }
    return { topSubject, weakestSubject };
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
      include: { students: { include: { profiles: true } } },
      orderBy: { assessment_date: 'desc' },
      take: 100,
    });
  }

  async recordReadingAssessment(userId: string, data: Record<string, unknown>) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });
    const staffId = staff?.id || userId;

    return this.prisma.reading_levels.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.studentId as string,
        assessment_date: new Date(data.date as string),
        reading_level: data.level as string,
        fluency_wpm: data.fluency ? Number(data.fluency) : null,
        accuracy_percent: data.accuracy ? Number(data.accuracy) : null,
        assessed_by: staffId,
      },
    });
  }
}
