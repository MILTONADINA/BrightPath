import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementOutcomeDto } from './dto/placement-outcome.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { recordPlacementOutcome } from './tvet-placement-outcome.helper';

/** feature-92 FR-012: reasoned, versioned, idempotent placement outcomes. */
@Injectable()
export class TvetPlacementOutcomeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly grants: PlacementGrantSource,
  ) {}

  record(
    placementId: string,
    tenantId: string,
    actorId: string,
    input: PlacementOutcomeDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return recordPlacementOutcome(this.prisma, this.audit, this.grants, {
      placementId,
      tenantId,
      actorId,
      input,
      organizationScope,
    });
  }
}
