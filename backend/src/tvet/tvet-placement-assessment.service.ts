import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementAssessmentSubmissionDto } from './dto/placement-assessment.dto';
import { recordPlacementAssessment } from './tvet-placement-assessment.helper';
import { PlacementGrantSource } from './tvet-placement-capability.guard';

/** feature-92 FR-011: immutable component outcomes by independently authorized assessors. */
@Injectable()
export class TvetPlacementAssessmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly grants: PlacementGrantSource,
  ) {}

  record(
    placementId: string,
    tenantId: string,
    assessorId: string,
    input: PlacementAssessmentSubmissionDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return recordPlacementAssessment(this.prisma, this.audit, this.grants, {
      placementId,
      tenantId,
      assessorId,
      input,
      organizationScope,
    });
  }
}
