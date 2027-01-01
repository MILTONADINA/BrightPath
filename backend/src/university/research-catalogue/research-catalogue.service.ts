import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { ResearchCatalogueApproverPort } from './research-catalogue-approver.port';
import {
  change,
  activateFamily,
  revokeActivation,
} from './research-catalogue-write.helper';
import {
  WITH_REVOCATION,
  activationView,
  requireCatalogueApprover,
  type CatalogueActor,
  type CatalogueScope,
} from './research-catalogue.helper';
import type {
  ResearchCatalogueActivateDto,
  ResearchCatalogueListQueryDto,
  ResearchCatalogueRevokeDto,
} from './dto/research-catalogue.dto';

import { choices, addDraft } from './research-catalogue-drafts.helper';

const PAGE = 100;

/** Ids are compared and locked in one spelling. */
const scopeOf = (
  actor: CatalogueActor,
  organizationId: string,
): CatalogueScope => ({
  ...actor,
  organizationId: organizationId.toLowerCase(),
});

/**
 * Feature 77 FR-025 to FR-028 - the school's research family catalogue. The
 * school-named approver is the only authority; no role is read.
 */
@Injectable()
export class ResearchCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approver: ResearchCatalogueApproverPort,
  ) {}

  async list(
    actor: CatalogueActor,
    organizationId: string,
    query: ResearchCatalogueListQueryDto,
  ) {
    const scope = scopeOf(actor, organizationId);
    await requireCatalogueApprover(this.approver, scope);
    const school = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    };
    const { cursor } = query;
    if (
      cursor &&
      !(await this.prisma.research_family_activations.findFirst({
        where: { ...school, id: cursor },
      }))
    ) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Page cursor not found',
      );
    }
    const limit = query.limit ?? PAGE;
    const rows = await this.prisma.research_family_activations.findMany({
      where: school,
      include: WITH_REVOCATION,
      orderBy: [{ activated_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const page = rows.slice(0, limit);
    return {
      choices: await choices(this.prisma, scope),
      items: page.map(activationView),
      pagination: 'LIVE_KEYSET' as const,
      limit,
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  draft(
    actor: CatalogueActor,
    organizationId: string,
    dto: ResearchCatalogueActivateDto,
  ) {
    const scope = scopeOf(actor, organizationId);
    return change(
      { prisma: this.prisma, approver: this.approver },
      scope,
      (tx) => addDraft(tx, scope, dto),
    );
  }

  async activate(
    actor: CatalogueActor,
    organizationId: string,
    dto: ResearchCatalogueActivateDto,
  ) {
    return activateFamily(
      { prisma: this.prisma, approver: this.approver },
      scopeOf(actor, organizationId),
      dto,
    );
  }

  async revoke(
    actor: CatalogueActor,
    organizationId: string,
    activationId: string,
    dto: ResearchCatalogueRevokeDto,
  ) {
    return revokeActivation(
      { prisma: this.prisma, approver: this.approver },
      scopeOf(actor, organizationId),
      activationId.toLowerCase(),
      dto,
    );
  }
}
