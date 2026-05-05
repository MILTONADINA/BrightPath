import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordMilestoneProgressDto } from '../dto/institution.dto';

@Injectable()
export class PrePrimaryMilestonesService {
  constructor(private readonly prisma: PrismaService) {}

  async getMilestones(userId: string, domain?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.developmental_milestones.findMany({
      where: { tenant_id: profile.tenant_id, domain: domain || undefined },
      orderBy: { age_range_months_min: 'asc' },
      take: 100,
    });
  }

  async getMilestoneProgress(userId: string, studentId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.child_milestone_progress.findMany({
      where: { tenant_id: profile.tenant_id, student_id: studentId },
      include: { developmental_milestones: true },
      orderBy: { observed_date: 'desc' },
      take: 100,
    });
  }

  async recordMilestoneProgress(
    userId: string,
    data: RecordMilestoneProgressDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });
    const staffId = staff?.id || userId;

    const existing = await this.prisma.child_milestone_progress.findUnique({
      where: {
        student_id_milestone_id: {
          student_id: data.student_id,
          milestone_id: data.milestone_id,
        },
      },
    });

    if (existing) {
      return this.prisma.child_milestone_progress.update({
        where: { id: existing.id },
        data: {
          status: data.status,
          observed_date: data.observed_date
            ? new Date(data.observed_date)
            : new Date(),
          notes: data.notes,
          assessed_by: staffId,
        },
      });
    }

    return this.prisma.child_milestone_progress.create({
      data: {
        tenant_id: profile.tenant_id,
        assessed_by: staffId,
        student_id: data.student_id,
        milestone_id: data.milestone_id,
        status: data.status,
        observed_date: data.observed_date
          ? new Date(data.observed_date)
          : new Date(),
        notes: data.notes,
      },
    });
  }
}
