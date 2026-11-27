import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  decideGradeRevision,
  type GradeRevisionDecision,
} from './grades-revision-decision.helper';

@Injectable()
export class GradesRevisionDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  decide(
    gradeId: string,
    revisionId: string,
    tenantId: string,
    userId: string,
    decision: GradeRevisionDecision,
  ) {
    return decideGradeRevision(this.prisma, this.audit, {
      gradeId,
      revisionId,
      tenantId,
      userId,
      decision,
    });
  }
}
