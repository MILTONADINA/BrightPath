import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import { toCaseSummary } from './counseling-case-open.helper';
import {
  CASE_SUMMARY_OPERATION,
  CASE_SUMMARY_SELECT,
  caseSummaryNotFound,
} from './counseling-case-summary.helper';
import { CaseSummaryDto } from './dto/case-open.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';

const RESOURCE = 'CounselingCase';

/**
 * The minimum an assigned professional reads about a case (US-10.2, FR-007):
 * its id, its referral id and its lifecycle state. Authority is the explicit
 * `counseling.case.read` capability plus a current assignment to the case; a
 * role label grants nothing. Every refusal is the same existence-hiding 404.
 */
@Injectable()
export class CounselingCaseSummaryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async readSummary(
    actor: CounselingActor,
    caseId: string,
  ): Promise<CaseSummaryDto> {
    const found = await requireCaseAccess(
      this.prisma,
      { capability: this.capability, audit: this.audit },
      {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        caseId,
        capability: COUNSELING_CAPABILITY.CASE_READ,
        operation: CASE_SUMMARY_OPERATION,
      },
    );
    // Prisma bypasses RLS: the read repeats the tenant, school and case
    // predicates instead of trusting the id the access check returned.
    const row = await this.prisma.counseling_cases.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: found.organization_id,
        id: found.id,
      },
      select: CASE_SUMMARY_SELECT,
    });
    if (!row) {
      this.audit.log({
        tenantId: actor.tenantId,
        userId: actor.actorId,
        action: 'READ',
        resourceType: RESOURCE,
        changes: counselingAuditFact({
          category: 'case',
          scope: 'case_denied',
          purpose: COUNSELING_CAPABILITY.CASE_READ,
          operation: CASE_SUMMARY_OPERATION,
        }),
      });
      throw caseSummaryNotFound();
    }
    // A READ has no mutation row as secondary evidence, so the access fact is
    // awaited: the summary is not released when its audit cannot be persisted.
    await this.audit.logAwait({
      tenantId: actor.tenantId,
      userId: actor.actorId,
      action: 'READ',
      resourceType: RESOURCE,
      changes: counselingAuditFact({
        category: 'case',
        scope: 'case.summary',
        purpose: COUNSELING_CAPABILITY.CASE_READ,
        operation: CASE_SUMMARY_OPERATION,
      }),
    });
    return toCaseSummary(row);
  }
}
