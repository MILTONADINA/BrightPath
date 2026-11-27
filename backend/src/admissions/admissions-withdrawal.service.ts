import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from './admissions-offer-helper';
import {
  ADMISSIONS_RESPONDENT_AUTHORITY,
  AdmissionsRespondentAuthorityPort,
} from './admissions-respondent-authority';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import {
  acceptedEnrolmentRefusal,
  applicationNotFound,
  applicationStateConflict,
  isStateConflict,
  StoredWithdrawal,
  toWithdrawalView,
  WITHDRAWABLE_STATES,
  withdrawApplicationInTx,
  withdrawalReplayOrConflict,
  withdrawCurrentOffer,
  WithdrawalView,
} from './admissions-withdrawal-helper';
import { AdmissionsWithdrawApplicationDto } from './dto/withdraw-application.dto';

/**
 * BP-APPLICATION-WITHDRAW-001 (FR-009). Withdraws one application under current
 * applicant or representative authority only. In one transaction it withdraws the
 * current ISSUED offer (compare-and-set), releases its reservation once, moves the
 * application to WITHDRAWN by compare-and-set and appends the withdrawal row with
 * its audit and outbox fact. No decision, offer, correction or appeal row is
 * updated or deleted. An ACCEPTED application is refused rather than cascaded, so
 * a separate accepted enrolment is never revoked silently. A repeat (same intent
 * or a later intent on an already withdrawn application) returns the one
 * withdrawal.
 */
@Injectable()
export class AdmissionsWithdrawalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
    @Inject(ADMISSIONS_RESPONDENT_AUTHORITY)
    private readonly authority: AdmissionsRespondentAuthorityPort,
  ) {}

  async withdraw(
    tenantId: string,
    applicationId: string,
    dto: AdmissionsWithdrawApplicationDto,
    principalId: string,
    now: Date = new Date(),
  ): Promise<WithdrawalView> {
    const organizationId = dto.organization_id;
    await this.scope.assert(
      tenantId,
      principalId,
      organizationId,
      'admissions.application_withdraw',
      'Application not found.',
    );
    const authority = await this.authority.resolve(
      tenantId,
      organizationId,
      applicationId,
      principalId,
      'BP-APPLICATION-WITHDRAW-001',
    );
    // An unrelated guardian, a payer and staff all land here: identical to unknown.
    if (!authority.allowed) throw applicationNotFound();

    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) {
      return withdrawalReplayOrConflict(
        replay,
        applicationId,
        organizationId,
        principalId,
      );
    }

    const application = await this.prisma.admission_applications.findFirst({
      where: {
        id: applicationId,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { id: true, state: true, version: true },
    });
    if (!application) throw applicationNotFound();

    const existing = await this.findForApplication(
      tenantId,
      organizationId,
      applicationId,
    );
    if (existing) return toWithdrawalView(existing);
    if (application.state === 'ACCEPTED') throw acceptedEnrolmentRefusal();
    if (
      !(WITHDRAWABLE_STATES as readonly string[]).includes(application.state)
    ) {
      throw applicationStateConflict(
        'The application is not in a state that accepts a withdrawal.',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const settled = await withdrawCurrentOffer(
          tx,
          this.audit,
          { tenantId, organizationId, applicationId, principalId },
          now,
        );
        const row = await withdrawApplicationInTx(tx, this.audit, {
          tenantId,
          organizationId,
          applicationId,
          applicationVersion: application.version,
          fromState: application.state,
          principalId,
          basis: authority.basis,
          intentId: dto.intent_id,
          offerId: settled.offerId,
          capacityOutcome: settled.capacityOutcome,
        });
        return toWithdrawalView(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error) && !isStateConflict(error)) throw error;
      // Lost race or lost acknowledgement: converge on the one withdrawal.
      const winner = await this.findByIntent(tenantId, dto.intent_id);
      if (winner) {
        return withdrawalReplayOrConflict(
          winner,
          applicationId,
          organizationId,
          principalId,
        );
      }
      const other = await this.findForApplication(
        tenantId,
        organizationId,
        applicationId,
      );
      if (other) return toWithdrawalView(other);
      throw error;
    }
  }

  private async findByIntent(
    tenantId: string,
    intentId: string,
  ): Promise<StoredWithdrawal | null> {
    const row = await this.prisma.admission_withdrawals.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    return (row as StoredWithdrawal | null) ?? null;
  }

  private async findForApplication(
    tenantId: string,
    organizationId: string,
    applicationId: string,
  ): Promise<StoredWithdrawal | null> {
    const row = await this.prisma.admission_withdrawals.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        application_id: applicationId,
      },
    });
    return (row as StoredWithdrawal | null) ?? null;
  }
}
