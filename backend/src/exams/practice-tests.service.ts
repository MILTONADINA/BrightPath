import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Shape returned to the portal PracticeTestList — mirrors the
 * PracticeTest interface in apps/portal/src/lib/api/exams/reports.ts.
 */
export interface PracticeTestModule {
  id: string;
  topic: string;
  subject: string;
  difficulty_level: string;
  practice_questions: unknown[];
}

/**
 * PracticeTestsService — lists the tenant-scoped seeded practice-test modules
 * (kcpe_prep_modules) consumed by the KCPE/BECE prep screens. Tenant is always
 * resolved from the caller JWT subject, never trusted from the client. Only
 * active modules are returned (is_active is the soft-delete proxy on this table).
 */
@Injectable()
export class PracticeTestsService {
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

  async list(userId: string, subject?: string): Promise<PracticeTestModule[]> {
    const tenantId = await this.resolveTenant(userId);

    const modules = await this.prisma.kcpe_prep_modules.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...(subject ? { subject } : {}),
      },
      select: {
        id: true,
        topic: true,
        subject: true,
        difficulty_level: true,
        practice_questions: true,
      },
      orderBy: [{ subject: 'asc' }, { sequence_order: 'asc' }],
      take: 500,
    });

    return modules.map((m) => ({
      id: m.id,
      topic: m.topic,
      subject: m.subject,
      difficulty_level: m.difficulty_level ?? 'medium',
      practice_questions: Array.isArray(m.practice_questions)
        ? (m.practice_questions as unknown[])
        : [],
    }));
  }
}
