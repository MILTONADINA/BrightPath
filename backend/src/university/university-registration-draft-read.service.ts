import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { DraftScopeDto } from './dto/tertiary-registration-draft.dto';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import { resolveLearnerAccess } from './university-learner-access.helper';
import {
  buildDraftView,
  type RegistrationDraftView,
} from './university-registration-draft.helper';

/**
 * UniversityRegistrationDraftReadService — FR-023. Reads the one retained draft
 * with its advisory conflicts and exact load; a lost save response is recovered
 * by reading it. Read-only: no capacity, fee or message is touched.
 */
@Injectable()
export class UniversityRegistrationDraftReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  async read(
    context: UniversityAuthorizationContext,
    query: DraftScopeDto,
  ): Promise<RegistrationDraftView> {
    const access = await resolveLearnerAccess(
      this.prisma,
      this.grants,
      context,
      query,
      'TERTIARY_DRAFT_DELEGATE',
      'DRAFT_DELEGATE_AUTHORITY_REFUSED',
    );
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: query.organization_id,
    };
    const row = await this.prisma.tertiary_registration_drafts.findFirst({
      where: {
        ...leaf,
        student_id: access.learnerId,
        programme_key: query.programme_key,
        period_key: query.period_key,
      },
    });
    return buildDraftView(this.prisma, leaf, row ? 'saved' : 'none', row);
  }
}
