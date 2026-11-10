import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { RequestEvidenceDto } from './dto/request-evidence.dto';

/** Application states from which a new evidence request may be issued. */
const REQUESTABLE_STATES: readonly string[] = ['SUBMITTED', 'UNDER_REVIEW'];

export interface EvidenceRequestView {
  id: string;
  application_id: string;
  policy_version_id: string;
  purpose: string;
  deadline_policy_ref: string;
  delivery_state: string;
  intent_id: string;
  created_at: Date;
}

interface StoredEvidenceRequest {
  id: string;
  application_id: string;
  organization_id: string;
  policy_version_id: string;
  purpose: string;
  deadline_policy_ref: string;
  delivery_state: string;
  intent_id: string;
  created_at: Date;
}

/**
 * BP-APPLICATION-EVIDENCE-REQUEST-001 (FR-002). Issues one versioned request for
 * approved evidence. The request never changes the application state and never
 * implies rejection; delivery is recorded separately and no verification fact is
 * written here.
 */
@Injectable()
export class AdmissionsEvidenceRequestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async requestEvidence(
    tenantId: string,
    applicationId: string,
    dto: RequestEvidenceDto,
    actorId: string,
  ): Promise<EvidenceRequestView> {
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.replayOrConflict(replay, applicationId, dto);

    const application = await this.prisma.admission_applications.findFirst({
      where: {
        id: applicationId,
        tenant_id: tenantId,
        organization_id: dto.organization_id,
      },
      select: { id: true, state: true },
    });
    if (!application) throw this.notFound();
    if (!REQUESTABLE_STATES.includes(application.state)) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
        'The application is not in a state that accepts evidence requests.',
      );
    }

    const policy = await this.prisma.admission_policy_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        policy_kind: 'EVIDENCE_CRITERIA',
      },
      orderBy: { version: 'desc' },
    });
    if (!policy) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
        'No approved admissions criteria are configured for this school.',
      );
    }
    if (!policy.allowed_evidence_purposes.includes(dto.purpose)) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_EVIDENCE_OUTSIDE_CRITERIA,
        'The requested evidence is outside the approved admissions criteria.',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.admission_evidence_requests.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            application_id: applicationId,
            policy_version_id: policy.id,
            purpose: dto.purpose,
            deadline_policy_ref: policy.deadline_policy_ref,
            intent_id: dto.intent_id,
            requested_by: actorId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId: actorId,
            action: 'CREATE',
            resourceType: 'AdmissionEvidenceRequest',
            resourceId: row.id,
            schoolId: dto.organization_id,
            changes: {
              purpose: dto.purpose,
              policy_version: policy.version,
            },
          },
          { tx },
        );
        return toView(row);
      });
    } catch (error) {
      // A concurrent replay of the same intent lost the unique race: return
      // the committed request instead of a second one.
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.replayOrConflict(winner, applicationId, dto);
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.admission_evidence_requests.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private replayOrConflict(
    row: StoredEvidenceRequest,
    applicationId: string,
    dto: RequestEvidenceDto,
  ): EvidenceRequestView {
    const same =
      row.application_id === applicationId &&
      row.organization_id === dto.organization_id &&
      row.purpose === dto.purpose;
    if (!same) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_INTENT_CONFLICT,
        'This intent was already used for a different evidence request.',
      );
    }
    return toView(row);
  }

  private notFound(): DomainException {
    return new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Application not found.',
    );
  }
}

function toView(row: {
  id: string;
  application_id: string;
  policy_version_id: string;
  purpose: string;
  deadline_policy_ref: string;
  delivery_state: string;
  intent_id: string;
  created_at: Date;
}): EvidenceRequestView {
  return {
    id: row.id,
    application_id: row.application_id,
    policy_version_id: row.policy_version_id,
    purpose: row.purpose,
    deadline_policy_ref: row.deadline_policy_ref,
    delivery_state: row.delivery_state,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
