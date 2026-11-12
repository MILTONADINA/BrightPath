import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import {
  intentConflict,
  isUniqueViolation,
} from './counseling-case-notes.helper';
import {
  activePolicy,
  completeRequest,
  disclosureRequestDigest,
  lawfulBasisUnlisted,
  policyAbsent,
  toRequestDto,
} from './counseling-disclosure.helper';
import { decideDisclosureRecord } from './counseling-disclosure-decision.helper';
import {
  DecideDisclosureDto,
  DisclosureDecisionDto,
  DisclosureRequestDto,
  ReceivedDisclosurePageDto,
  ReceivedDisclosureQueryDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';
import { listReceivedDisclosures } from './counseling-disclosure-received.helper';
import { counselingAuditFact } from './counseling-audit-fact.helper';

const RESOURCE = 'CounselingDisclosure';

/**
 * Authorized minimum disclosure (FR-003). Requesting needs the request
 * capability and a current case assignment; deciding needs the separate
 * authorize capability (see counseling-disclosure-decision.helper.ts). Nothing
 * is released by a request: a disclosure stays PENDING until a decider approves
 * it, and a rejected one leaves the case as it was. The policy value (LB-08) is
 * read at call time and absent means refused.
 */
@Injectable()
export class CounselingDisclosureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async requestDisclosure(
    actor: CounselingActor,
    caseId: string,
    dto: RequestDisclosureDto,
  ): Promise<DisclosureRequestDto> {
    const digest = disclosureRequestDigest(caseId, dto);
    try {
      return await this.writeRequest(actor, caseId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent replay committed first: return it, or 409 if different.
      return this.writeRequest(actor, caseId, dto, digest);
    }
  }

  private writeRequest(
    actor: CounselingActor,
    caseId: string,
    dto: RequestDisclosureDto,
    digest: string,
  ): Promise<DisclosureRequestDto> {
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.DISCLOSE_REQUEST,
          operation: 'counseling.disclosure.request',
        },
      );
      const prior = await tx.counseling_disclosures.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest || prior.case_id !== found.id) {
          throw intentConflict();
        }
        return toRequestDto(prior);
      }
      const policy = await activePolicy(
        tx,
        actor.tenantId,
        found.organization_id,
      );
      if (!policy) throw policyAbsent();
      const complete = completeRequest(dto);
      if (!policy.lawful_bases.includes(complete.lawful_basis_code)) {
        throw lawfulBasisUnlisted();
      }
      const row = await tx.counseling_disclosures.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: found.organization_id,
          case_id: found.id,
          reason: complete.reason,
          recipient: complete.recipient,
          recipient_principal_id: dto.recipient_principal_id ?? null,
          lawful_basis_code: complete.lawful_basis_code,
          fields: complete.fields,
          urgency: dto.urgency ?? 'ROUTINE',
          policy_version: policy.version,
          requested_by: actor.actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: RESOURCE,
          changes: counselingAuditFact({
            category: 'disclosure',
            scope: 'disclosure.requested',
            purpose: COUNSELING_CAPABILITY.DISCLOSE_REQUEST,
            extra: { state: row.state },
          }),
        },
        { tx },
      );
      return toRequestDto(row);
    });
  }

  decideDisclosure(
    actor: CounselingActor,
    caseId: string,
    disclosureId: string,
    dto: DecideDisclosureDto,
  ): Promise<DisclosureDecisionDto> {
    return decideDisclosureRecord(
      { prisma: this.prisma, audit: this.audit, capability: this.capability },
      actor,
      caseId,
      disclosureId,
      dto,
    );
  }

  /** The approved disclosures addressed to the caller (recipient projection). */
  listReceived(
    actor: CounselingActor,
    query: ReceivedDisclosureQueryDto,
  ): Promise<ReceivedDisclosurePageDto> {
    return listReceivedDisclosures(
      { prisma: this.prisma, audit: this.audit, capability: this.capability },
      actor,
      query,
    );
  }
}
