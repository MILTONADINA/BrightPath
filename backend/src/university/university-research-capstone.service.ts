import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { UniversityResearchAccessService } from './university-research-access.service';
import { capstoneStatusView } from './university-research-capstone.helper';

/**
 * UniversityResearchCapstoneService - FR-020 / FR-021 / US-77.12. Reports the
 * capstone's progression (proposal, supervisor assignment, research or development,
 * report submission, presentation), whether the versioned capstone rule and its
 * required authorities allow the activity, and whether the assessment contributes
 * to an award. The caller must hold a live supervision relationship on the project
 * (role labels grant nothing; outside the school the project answers 404). The same
 * gate refuses the presentation write (the defence record) while a predecessor is
 * pending.
 */
@Injectable()
export class UniversityResearchCapstoneService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: UniversityResearchAccessService,
  ) {}

  async status(context: UniversityAuthorizationContext, projectId: string) {
    await this.access.readProject(context, projectId, 'supervision');
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    return capstoneStatusView(this.prisma, project, new Date());
  }
}
