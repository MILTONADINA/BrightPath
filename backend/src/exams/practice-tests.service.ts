import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { refusePracticeCatalogue } from './practice-catalogue-refusal.helper';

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
 * J089: catalogue scope, supplier and content rights await the owner. Existing
 * rows are not evidence of an approved offering. Refuse in every runtime,
 * including development, without reading or projecting owner-gated content.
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

  async list(userId: string, _subject?: string): Promise<PracticeTestModule[]> {
    await this.resolveTenant(userId);
    return refusePracticeCatalogue();
  }
}
