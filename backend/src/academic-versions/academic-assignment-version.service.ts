import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssignmentVersionBodyDto,
  ListAssignmentHistoryQueryDto,
} from './dto/assignment-version.dto';
import { resolveAcademicVersionTenant } from './academic-version-intent.helper';
import { assertAcademicVersionScope } from './academic-version-scope.helper';
import { listAssignmentHistory } from './academic-assignment-version.read.helper';
import { createAssignmentVersion } from './academic-assignment-version.write.helper';
import { supersedeAssignmentVersion } from './academic-assignment-version.supersede.helper';

/** BP-ACADEMIC-ASSIGNMENT-001 (FR-001, FR-002): staff assignment versions with effective dates. */
@Injectable()
export class AcademicAssignmentVersionService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: AssignmentVersionBodyDto) {
    return createAssignmentVersion(this.prisma, userId, dto);
  }

  supersede(
    userId: string,
    assignmentKey: string,
    dto: AssignmentVersionBodyDto,
  ) {
    return supersedeAssignmentVersion(this.prisma, userId, assignmentKey, dto);
  }

  async history(
    userId: string,
    assignmentKey: string,
    query: ListAssignmentHistoryQueryDto,
  ) {
    const tenantId = await resolveAcademicVersionTenant(this.prisma, userId);
    await assertAcademicVersionScope(
      this.prisma,
      tenantId,
      userId,
      query.organization_id,
    );
    return listAssignmentHistory(this.prisma, tenantId, assignmentKey, query);
  }
}
