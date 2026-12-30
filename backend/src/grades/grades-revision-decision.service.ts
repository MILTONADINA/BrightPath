import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  decideGradeRevision,
  type GradeRevisionDecision,
} from './grades-revision-decision.helper';
import { assertGradeRevisionDecidable } from './grades-write-authority.helper';

@Injectable()
export class GradesRevisionDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** BP-GRADE-APPROVE-001 in the grade's school, decided first (FR-008). */
  async decide(
    gradeId: string,
    revisionId: string,
    tenantId: string,
    userId: string,
    decision: GradeRevisionDecision,
  ) {
    await assertGradeRevisionDecidable(this.prisma, tenantId, userId, gradeId);
    return decideGradeRevision(this.prisma, this.audit, {
      gradeId,
      revisionId,
      tenantId,
      userId,
      decision,
    });
  }
}
