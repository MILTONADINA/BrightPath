import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  RecordPlacementEvidenceDto,
  PublishPlacementRequirementDto,
} from './dto/placement-evidence.dto';
import { PublishPlanObligationsDto } from './dto/placement-plan.dto';
import { publishPlanObligations } from './tvet-placement-plan.helper';
import {
  publishPlacementRequirement,
  recordPlacementEvidence,
} from './tvet-placement-evidence-write.helper';

/** feature-92 FR-001/FR-002: evidence and requirement writes (append-only, versioned). */
@Injectable()
export class TvetPlacementEvidenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  recordEvidence(
    tenantId: string,
    actorId: string,
    input: RecordPlacementEvidenceDto,
  ) {
    return recordPlacementEvidence(this.prisma, this.audit, {
      tenantId,
      actorId,
      input,
    });
  }

  publishRequirement(
    tenantId: string,
    actorId: string,
    input: PublishPlacementRequirementDto,
  ) {
    return publishPlacementRequirement(this.prisma, this.audit, {
      tenantId,
      actorId,
      input,
    });
  }

  publishPlanObligations(
    placementId: string,
    tenantId: string,
    actorId: string,
    input: PublishPlanObligationsDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return publishPlanObligations(this.prisma, this.audit, {
      placementId,
      tenantId,
      actorId,
      input,
      organizationScope,
    });
  }
}
