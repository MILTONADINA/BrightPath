import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { inForce } from './admissions-effective-window.helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import {
  admissionsNotFound,
  AdmissionsSchoolScope,
} from './admissions-school-scope.helper';
import { isUniqueViolation } from './admissions-write-error.helper';
import {
  EvidenceRequestView,
  toEvidenceRequestView,
} from './admissions-evidence-request-view.helper';
import { RequestEvidenceDto } from './dto/request-evidence.dto';

/** Application states from which a new evidence request may be issued. */
const REQUESTABLE_STATES: readonly string[] = ['SUBMITTED', 'UNDER_REVIEW'];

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
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async requestEvidence(
    tenantId: string,
    applicationId: string,
    dto: RequestEvidenceDto,
    actorId: string,
  ): Promise<EvidenceRequestView> {
    await this.scope.assert(
      tenantId,
      actorId,
      dto.organization_id,
      'admissions.evidence_request',
      'Application not found.',
    );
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
    if (!application) throw admissionsNotFound('Application not found.');
    if (!REQUESTABLE_STATES.includes(application.state)) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
        'The application is not in a state that accepts evidence requests.',
      );
    }

    const policy = inForce(
      await this.prisma.admission_policy_versions.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          policy_kind: 'EVIDENCE_CRITERIA',
        },
        orderBy: { version: 'desc' },
      }),
    );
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
        await recordAdmissionFact(
          tx,
          this.audit,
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
          'ADMISSION_EVIDENCE_REQUESTED',
        );
        return toEvidenceRequestView(row);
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
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
        'This intent was already used for a different evidence request.',
      );
    }
    return toEvidenceRequestView(row);
  }
}
