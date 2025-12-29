import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StatsService {
  constructor(private prisma: PrismaService) {}

  async getDashboardStats() {
    const [
      studentsCount,
      teachersCount,
      parentsCount,
      activeClasses,
      activeTerms,
      recentAnnouncements,
    ] = await Promise.all([
      this.prisma.students.count({ where: { current_status: 'active' } }),
      this.prisma.staff.count({ where: { employment_status: 'active' } }),
      this.prisma.guardians.count(),
      this.prisma.classes.count({ where: { is_active: true } }),
      this.prisma.terms.count({ where: { is_current: true } }),
      this.prisma.announcements.findMany({
        take: 5,
        orderBy: { created_at: 'desc' },
        where: { is_published: true },
      }),
    ]);

    return {
      counts: {
        students: studentsCount,
        teachers: teachersCount,
        parents: parentsCount,
        classes: activeClasses,
        activeTerms: activeTerms,
      },
      recentActivity: {
        announcements: recentAnnouncements,
      },
    };
  }
}
