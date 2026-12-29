import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type {
  InstitutionModelRegistrationCaseCreateDto,
  InstitutionModelRegistrationEvidenceDto,
} from './dto/university-professional-registration.dto';
import {
  REGISTRATION_PREPARATION_AUTHORITY,
  TERTIARY_CAPABILITY_GRANTS,
  requireTertiaryCapability,
  type RegistrationPreparationAuthority,
  type TertiaryCapabilityGrantSource,
} from './university-tertiary-ports';
import {
  assertRegistrationPreparationEnabled,
  bindingView,
  caseView,
  requireChecklist,
  requirePreparer,
} from './university-registration-readiness.helper';
import {
  bindEvidenceInTx,
  caseReadiness,
  caseScope,
  createCaseInTx,
} from './university-professional-registration-write.helper';
import {
  isUniqueViolation,
  tertiaryIntentConflict,
  tertiaryIntentDigest,
  versionConflict,
} from './university-structure-versions.helper';
import {
  requireTertiaryLeaf,
  type TertiaryLeafScope,
} from './university-tertiary-scope.helper';

type Capability = Parameters<typeof requireTertiaryCapability>[1]['capability'];

/**
 * features/feature-62 FR-019 / US-62.8: professional-registration PREPARATION.
 * Disabled first (O-62-5, its own profile row), then capability-gated (deny by
 * default), then bound to the exact leaf, learner, regulator, jurisdiction,
 * route and effective checklist. Nothing here submits, decides or licenses.
 */
@Injectable()
export class UniversityProfessionalRegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TERTIARY_CAPABILITY_GRANTS)
    private readonly grants: TertiaryCapabilityGrantSource,
    @Inject(REGISTRATION_PREPARATION_AUTHORITY)
    private readonly authority: RegistrationPreparationAuthority,
  ) {}

  async createCase(
    context: UniversityAuthorizationContext,
    dto: InstitutionModelRegistrationCaseCreateDto,
  ) {
    assertRegistrationPreparationEnabled();
    const scope = await requireTertiaryLeaf(
      this.prisma,
      context,
      dto.organization_id,
      'registration_preparation.write',
    );
    await this.require(scope, 'tertiary.registration_preparation.case.create');
    const learner = await this.prisma.students.findFirst({
      where: {
        id: dto.learner_student_id,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!learner) throw new NotFoundException('Learner not found');
    const preparer = await requirePreparer(this.authority, scope, learner.id);
    const checklist = await requireChecklist(
      this.authority,
      dto.regulator_ref,
      dto.jurisdiction_code,
      dto.route_ref,
    );
    const digest = tertiaryIntentDigest('registration_case.create', scope, {
      ...dto,
      intent_id: undefined,
      checklist: checklist.checklistVersionRef,
    });
    const replay = await this.prisma.registration_preparation_cases.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: dto.intent_id,
      },
    });
    if (replay) {
      if (replay.intent_digest !== digest) throw tertiaryIntentConflict();
      return caseView(replay);
    }
    try {
      return await this.prisma.$transaction((tx) =>
        createCaseInTx(tx, scope, dto, learner, preparer, checklist, digest),
      );
    } catch (error) {
      if (isUniqueViolation(error))
        throw versionConflict('This case changed concurrently');
      throw error;
    }
  }

  async bindEvidence(
    context: UniversityAuthorizationContext,
    caseId: string,
    dto: InstitutionModelRegistrationEvidenceDto,
  ) {
    assertRegistrationPreparationEnabled();
    const scope = await caseScope(
      this.prisma,
      context,
      caseId,
      'registration_preparation.write',
    );
    await this.require(
      scope,
      'tertiary.registration_preparation.evidence.bind',
    );
    const digest = tertiaryIntentDigest('registration_evidence.bind', scope, {
      ...dto,
      intent_id: undefined,
      case_id: caseId,
    });
    const prior = await this.prisma.registration_evidence_bindings.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: dto.intent_id,
      },
    });
    if (prior) {
      if (prior.intent_digest !== digest) throw tertiaryIntentConflict();
      return bindingView(prior);
    }
    try {
      return await this.prisma.$transaction((tx) =>
        bindEvidenceInTx(tx, this.authority, scope, caseId, dto, digest),
      );
    } catch (error) {
      if (isUniqueViolation(error))
        throw versionConflict('This evidence changed concurrently');
      throw error;
    }
  }

  async readiness(context: UniversityAuthorizationContext, caseId: string) {
    assertRegistrationPreparationEnabled();
    const scope = await caseScope(
      this.prisma,
      context,
      caseId,
      'registration_preparation.read',
    );
    await this.require(
      scope,
      'tertiary.registration_preparation.readiness.read',
    );
    return caseReadiness(this.prisma, this.authority, scope, caseId);
  }

  private require(scope: TertiaryLeafScope, capability: Capability) {
    return requireTertiaryCapability(this.grants, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      actorId: scope.actorId,
      capability,
      secondFactorVerified: scope.secondFactorVerified,
      impersonated: scope.impersonated,
    });
  }
}
