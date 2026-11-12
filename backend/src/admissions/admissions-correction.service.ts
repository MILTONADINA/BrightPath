import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { recordAdmissionFact } from './admissions-fact.helper';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { CorrectApplicationDto } from './dto/correct-application.dto';
import {
  CorrectionView,
  correctionReplayOrConflict,
  dependentOfferActive,
  isUniqueViolation,
  notFound,
  staleBase,
  toView,
} from './admissions-correction-helper';

/** Application states a correction may be recorded against. */
const CORRECTABLE_STATES = ['SUBMITTED', 'UNDER_REVIEW', 'DECIDED'];

/**
 * BP-APPLICATION-CORRECT-001 (FR-008). Records one append-only correction and
 * moves the application version by compare-and-set, in one transaction with the
 * audit row. The decision and offer rows are not rewritten. A correction is
 * refused while an ISSUED offer depends on the application, so an accepted offer
 * is never changed silently; later decisions and offers see the new version and
 * must be revalidated against it.
 */
@Injectable()
export class AdmissionsCorrectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async correctApplication(
    tenantId: string,
    applicationId: string,
    dto: CorrectApplicationDto,
    correctorId: string,
  ): Promise<CorrectionView> {
    await this.scope.assert(
      tenantId,
      correctorId,
      dto.organization_id,
      'admissions.correct',
      'Application not found.',
    );
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return correctionReplayOrConflict(replay, applicationId, dto);

    const application = await this.prisma.admission_applications.findFirst({
      where: {
        id: applicationId,
        tenant_id: tenantId,
        organization_id: dto.organization_id,
      },
      select: { id: true, state: true, version: true },
    });
    if (!application) throw notFound();
    if (!CORRECTABLE_STATES.includes(application.state)) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
        'The application is not in a state that accepts a correction.',
      );
    }
    const issued = await this.prisma.admission_offers.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        application_id: application.id,
        offer_state: 'ISSUED',
      },
      select: { id: true },
    });
    if (issued) throw dependentOfferActive();
    if (dto.base_version !== application.version) throw staleBase();

    const last = await this.prisma.admission_corrections.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        application_id: application.id,
      },
      orderBy: { correction_version: 'desc' },
      select: { correction_version: true },
    });
    const correctionVersion = (last?.correction_version ?? 0) + 1;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const moved = await tx.admission_applications.updateMany({
          where: {
            id: application.id,
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            state: { in: CORRECTABLE_STATES },
            version: application.version,
          },
          data: { version: { increment: 1 } },
        });
        if (moved.count !== 1) throw staleBase();

        const row = await tx.admission_corrections.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            application_id: application.id,
            correction_version: correctionVersion,
            base_version: dto.base_version,
            correction_kind: dto.correction_kind,
            reason: dto.reason,
            corrected_by: correctorId,
            intent_id: dto.intent_id,
          },
        });
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            userId: correctorId,
            action: 'CREATE',
            resourceType: 'AdmissionCorrection',
            resourceId: row.id,
            schoolId: dto.organization_id,
            changes: {
              correction_version: correctionVersion,
              correction_kind: dto.correction_kind,
            },
          },
          'ADMISSION_CORRECTION_RECORDED',
        );
        return toView({ ...row, organization_id: dto.organization_id });
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner)
          return correctionReplayOrConflict(winner, applicationId, dto);
        throw staleBase();
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.admission_corrections.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }
}
