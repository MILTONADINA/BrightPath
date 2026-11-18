import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  decideRecognitionFields,
  type AwardDecisionRecord,
  type IssuerDisclosurePolicy,
  type RecognitionDecision,
} from './recognition-disclosure.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

export type RecognitionFieldsResult = RecognitionDecision & {
  issuer_id: string;
  schema_version: number | null;
};

/**
 * FR-025 / US-90.13 (BP-BLUEPRINT-0591-001): answers which recognition fields a
 * transcript request may carry for an issuer. Awards are the latest decision per
 * award_code for the request's student; the issuer policy is the latest version.
 * The read is audited in the same call.
 */
@Injectable()
export class TranscriptRecognitionReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recognitionFieldsForRequest(
    requestId: string,
    tenantId: string,
    issuerId: string,
    userId: string,
  ): Promise<RecognitionFieldsResult> {
    const request = await this.prisma.transcript_requests.findFirst({
      where: {
        id: requestId,
        ...(await transcriptRequestSchoolWhere(this.prisma, tenantId, userId)),
      },
      select: { student_id: true },
    });
    if (!request) throw new NotFoundException('Transcript request not found');
    const rows = await this.prisma.transcript_award_decisions.findMany({
      where: { tenant_id: tenantId, student_id: request.student_id },
      orderBy: { recorded_seq: 'desc' },
      distinct: ['award_code'],
      take: 100,
      select: { award_code: true, status: true, consent: true },
    });
    const policyRow =
      await this.prisma.transcript_disclosure_policies.findFirst({
        where: { tenant_id: tenantId, issuer_id: issuerId },
        orderBy: { schema_version: 'desc' },
      });
    const policy: IssuerDisclosurePolicy | null = policyRow
      ? {
          issuer_id: policyRow.issuer_id,
          schema_version: policyRow.schema_version,
          disclosed_recognition_fields: policyRow.disclosed_recognition_fields,
        }
      : null;
    const awards: AwardDecisionRecord[] = rows.map((row) => ({
      award_code: row.award_code,
      status: row.status as AwardDecisionRecord['status'],
      consent: row.consent as AwardDecisionRecord['consent'],
    }));
    const decision = decideRecognitionFields({ awards, policy });
    await this.audit.logAwait({
      tenantId,
      userId,
      action: 'READ',
      resourceType: 'TranscriptRecognitionFields',
      resourceId: requestId,
      changes: {
        issuer_id: issuerId,
        published: decision.published,
        withheld: decision.withheld,
      },
    });
    return {
      ...decision,
      issuer_id: issuerId,
      schema_version: policy?.schema_version ?? null,
    };
  }
}
