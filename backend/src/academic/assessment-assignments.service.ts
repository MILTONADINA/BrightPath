import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  listAssignmentHolders,
  listMyAssignments,
} from './assessment-assignments-read.helper';
import type { AssessmentReadActor } from './assessment-read-actor.helper';
import type {
  AcademicStructureAssignmentHoldersQueryDto,
  AcademicStructureAssignmentListQueryDto,
} from './dto/academic-assessment-assignments.dto';

/**
 * BP-ASSESSMENT-DEFINE-001 US-02.2: read-only assignment lists behind the definition form
 * pickers. Rules and predicates live in assessment-assignments-read.helper.ts.
 */
@Injectable()
export class AssessmentAssignmentsService {
  constructor(private readonly prisma: PrismaService) {}

  mine(
    query: AcademicStructureAssignmentListQueryDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
    actor: AssessmentReadActor,
  ) {
    return listMyAssignments(this.prisma, query, scope, tenantId, actor);
  }

  holders(
    query: AcademicStructureAssignmentHoldersQueryDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
    actor: AssessmentReadActor,
  ) {
    return listAssignmentHolders(this.prisma, query, scope, tenantId, actor);
  }
}
