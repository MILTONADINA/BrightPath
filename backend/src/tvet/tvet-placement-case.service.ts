import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlacementCaseListQueryDto,
  PlacementCaseOpenDto,
  PlacementCaseRouteDto,
} from './dto/placement-case.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { PLACEMENT_CASES } from './tvet-placement-case-catalogue';
import { openPlacementCase } from './tvet-placement-case-open.helper';
import {
  listPlacementCases,
  readPlacementCase,
} from './tvet-placement-case-read.helper';
import { routePlacementCase } from './tvet-placement-case-route.helper';

/**
 * feature-92 FR-015 / FR-017: explicit placement case states and their
 * human-chosen recovery routes. Every effect is capability-gated (deny by
 * default), idempotent by intent_id, version-checked and audited in its
 * transaction. No path here completes a placement or acts on elapsed time.
 */
@Injectable()
export class TvetPlacementCaseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly grants: PlacementGrantSource,
  ) {}

  catalogue() {
    return PLACEMENT_CASES;
  }

  open(
    placementId: string,
    tenantId: string,
    actorId: string,
    input: PlacementCaseOpenDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return openPlacementCase(this.prisma, this.audit, this.grants, {
      placementId,
      tenantId,
      actorId,
      input,
      organizationScope,
    });
  }

  route(
    caseId: string,
    tenantId: string,
    actorId: string,
    input: PlacementCaseRouteDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return routePlacementCase(this.prisma, this.audit, this.grants, {
      caseId,
      tenantId,
      actorId,
      input,
      organizationScope,
    });
  }

  list(
    placementId: string,
    tenantId: string,
    actorId: string,
    query: PlacementCaseListQueryDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return listPlacementCases(this.prisma, this.grants, placementId, query, {
      tenantId,
      actorId,
      organizationScope,
    });
  }

  read(
    caseId: string,
    tenantId: string,
    actorId: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    return readPlacementCase(this.prisma, this.grants, caseId, {
      tenantId,
      actorId,
      organizationScope,
    });
  }
}
