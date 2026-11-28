import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { buildClinicVisitUpdateData } from '../clinic-visits/clinic-visits.helpers';
import { clinicVisitResponse } from '../clinic-visits/clinic-visits-list.helper';
import {
  clinicalItemsFromFields,
  readClinicVisitItems,
  writeClinicVisitItems,
} from '../clinic-visits/clinic-visit-items.helper';
import { CorrectClinicalEncounterDto } from './dto/correct-clinical-encounter.dto';
import { requireCurrentConsentPolicy } from './clinical-consent-policy.helper';
import {
  correctionDigest,
  fieldsOf,
  snapshotOf,
} from './clinical-encounter-correction.helper';
import {
  CLINICAL_AUTHORITY_PORT,
  CLINICAL_CONSENT_PORT,
  type ClinicalAuthorityPort,
  type ClinicalConsentPort,
} from './clinical-encounter.ports';

/**
 * US-07.2 / FR-002: a correction is an attributable, append-only version of one
 * encounter. The encounter keeps its identity; the base version it was read at
 * must still be current, the actor must hold the clinical capability, and the
 * learner's consent/assent must be read at commit.
 */
@Injectable()
export class ClinicalEncounterCorrectionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLINICAL_CONSENT_PORT)
    private readonly consent: ClinicalConsentPort,
    @Inject(CLINICAL_AUTHORITY_PORT)
    private readonly authority: ClinicalAuthorityPort,
  ) {}

  async correct(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    encounterId: string,
    dto: CorrectClinicalEncounterDto,
  ) {
    const existing = await this.prisma.clinic_visits.findFirst({
      where: {
        id: encounterId,
        tenant_id: tenantId,
        deleted_at: null,
        restricted_at: null,
      },
    });
    // Unknown id, another tenant and another school answer the same body.
    if (
      !existing ||
      !scopeCoversOrganization(scope, existing.organization_id)
    ) {
      throw new NotFoundException('Clinical encounter not found');
    }
    const grant = {
      tenantId,
      organizationId: existing.organization_id,
      actorId,
    };
    if (!(await this.authority.hasEncounterCorrectionAuthority(grant))) {
      throw new ForbiddenException('Clinical correction authority is required');
    }
    const digest = correctionDigest(
      { ...grant, intentId: dto.intent_id },
      encounterId,
      dto,
    );
    // FR-011: a replayed intent matches only this encounter, operation, actor,
    // school and content; a reused intent for another correction conflicts.
    const prior = await this.prisma.clinic_visit_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.visit_id !== encounterId || prior.effect_digest !== digest) {
        throw new ConflictException(
          'This intent id was used for a different encounter correction',
        );
      }
      return { ...clinicVisitResponse(existing), replayed: true };
    }
    // FR-002 / LB-07: no published school policy means no consented correction.
    const policy = await requireCurrentConsentPolicy(
      this.prisma,
      tenantId,
      existing.organization_id,
    );
    const assented = await this.consent.assentForCorrection({
      ...grant,
      learnerId: existing.student_id,
    });
    if (!assented) {
      throw new UnprocessableEntityException('Learner assent is not recorded');
    }
    if (dto.base_version !== existing.version_no) {
      throw new ConflictException(
        'Clinical encounter changed since the base version was read',
      );
    }
    const next = existing.version_no + 1;
    // US-07.1: the snapshot carries the current clinical items, read here.
    const current =
      (
        await readClinicVisitItems(
          this.prisma,
          tenantId,
          existing.organization_id,
          [encounterId],
        )
      ).get(encounterId) ?? {};
    const merged = {
      ...clinicVisitResponse(existing),
      ...current,
      ...fieldsOf(dto),
    };
    return this.prisma.$transaction(async (tx) => {
      // Compare-and-swap on the base version, school and learner read above.
      const [row] = await tx.clinic_visits.updateManyAndReturn({
        where: {
          id: encounterId,
          tenant_id: tenantId,
          organization_id: existing.organization_id,
          student_id: existing.student_id,
          version_no: dto.base_version,
          deleted_at: null,
          restricted_at: null,
        },
        data: {
          ...buildClinicVisitUpdateData(dto),
          version_no: next,
        },
      });
      if (!row) {
        throw new ConflictException(
          'Clinical encounter changed since the base version was read',
        );
      }
      await writeClinicVisitItems(
        tx,
        tenantId,
        existing.organization_id,
        encounterId,
        clinicalItemsFromFields(dto),
      );
      await tx.clinic_visit_versions.create({
        data: {
          tenant_id: tenantId,
          organization_id: existing.organization_id,
          visit_id: encounterId,
          version_no: next,
          base_version_no: dto.base_version,
          actor_id: actorId,
          reason: dto.reason,
          intent_id: dto.intent_id,
          effect_digest: digest,
          consent_policy_version_id: policy.id,
          content: snapshotOf(merged) as Prisma.InputJsonObject,
        },
      });
      return { ...clinicVisitResponse(row), replayed: false };
    });
  }
}
