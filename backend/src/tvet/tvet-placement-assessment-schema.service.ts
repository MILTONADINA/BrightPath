import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementAssessmentSchemaDto } from './dto/placement-assessment-schema.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import {
  placementAssessmentRequirements,
  programAssessmentSchema,
  publishAssessmentSchema,
} from './tvet-placement-assessment-schema.helper';

/** feature-92 FR-010: the approved placement assessment schema per programme. */
@Injectable()
export class TvetPlacementAssessmentSchemaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly grants: PlacementGrantSource,
  ) {}

  publish(
    programId: string,
    tenantId: string,
    actorId: string,
    input: PlacementAssessmentSchemaDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return publishAssessmentSchema(this.prisma, this.audit, this.grants, {
      programId,
      tenantId,
      actorId,
      input,
      organizationScope,
    });
  }

  current(
    programId: string,
    tenantId: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    return programAssessmentSchema(this.prisma, {
      programId,
      tenantId,
      organizationScope,
    });
  }

  requirements(
    placementId: string,
    tenantId: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    return placementAssessmentRequirements(this.prisma, {
      placementId,
      tenantId,
      organizationScope,
    });
  }
}
