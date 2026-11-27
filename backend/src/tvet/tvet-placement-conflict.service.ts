import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DeclarePlacementConflictDto } from './dto/placement-conflict.dto';
import { declarePlacementConflict } from './tvet-placement-conflict.helper';

/** feature-92 FR-003: conflict declarations that feed the approval authority check. */
@Injectable()
export class TvetPlacementConflictService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  declareConflict(
    placementId: string,
    tenantId: string,
    declaredBy: string,
    input: DeclarePlacementConflictDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return declarePlacementConflict(this.prisma, this.audit, {
      placementId,
      tenantId,
      declaredBy,
      input,
      organizationScope,
    });
  }
}
