import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireCurrentConsentPolicy } from '../clinical-encounters/clinical-consent-policy.helper';
import {
  clinicalItemsFromFields,
  writeClinicVisitItems,
} from './clinic-visit-items.helper';
import {
  CLINICAL_ENCOUNTER_CREATE_PORT,
  ENCOUNTER_CREATE_OPERATION,
  auditClinicalFact,
  clinicalAssentMissing,
  clinicalAuthorityMissing,
  clinicalIntentConflict,
  clinicalNotFound,
  encounterCreateData,
  encounterCreateDigest,
  encounterIntentData,
  encounterVersionData,
  isUniqueViolation,
  resolveClinicalLearner,
  toEncounterCreateResult,
  type ClinicalEncounterCreatePort,
  type ClinicalLearnerGrantInput,
} from './clinical.helper';
import type {
  ClinicalCreateEncounterDto,
  ClinicalEncounterCreateResultDto,
} from './dto/clinical.dto';

type IntentRow = {
  organization_id: string;
  visit_id: string;
  operation: string;
  actor_id: string;
  effect_digest: string;
};

/**
 * US-07.2 / FR-002 (BP-HEALTH-ENCOUNTER-001): record a scoped clinical
 * encounter under professional authority and the lawful consent/assent policy.
 *
 * Order of checks (API Requirements authorization predicate): scope and
 * learner leaf, exact clinical capability, intent replay, published consent
 * policy, learner assent at commit. One intent keeps one encounter identity;
 * the encounter, its clinical items, version 1, the intent ledger row and the
 * audit fact are written in one transaction (FR-011, BP-AUDIT-WRITE-001).
 */
@Injectable()
export class ClinicalEncounterCreateService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLINICAL_ENCOUNTER_CREATE_PORT)
    private readonly authority: ClinicalEncounterCreatePort,
  ) {}

  async create(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope | undefined,
    dto: ClinicalCreateEncounterDto,
  ): Promise<ClinicalEncounterCreateResultDto> {
    const learner = await resolveClinicalLearner(
      this.prisma,
      tenantId,
      dto.learner_id,
      scope,
    );
    const grant: ClinicalLearnerGrantInput = { tenantId, actorId, ...learner };
    // Role rank grants nothing: the configured clinical authority decides.
    if (!(await this.authority.hasEncounterCreateAuthority(grant))) {
      throw clinicalAuthorityMissing();
    }
    const digest = encounterCreateDigest(
      {
        tenantId,
        organizationId: learner.organizationId,
        actorId,
        intentId: dto.intent_id,
      },
      learner.learnerId,
      dto,
    );
    const prior = await this.findIntent(tenantId, dto.intent_id);
    if (prior) return this.replay(prior, digest, grant);
    // FR-002 / LB-07: no published school policy, nothing is written (422).
    const policy = await requireCurrentConsentPolicy(
      this.prisma,
      tenantId,
      learner.organizationId,
    );
    if (!(await this.authority.assentForEncounter(grant))) {
      throw clinicalAssentMissing();
    }
    try {
      const row = await this.write(grant, policy.id, digest, dto);
      return toEncounterCreateResult(row, false);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // Lost race on the tenant+intent key: an identical create by the winner
      // is this create's replay; anything else is a reused intent.
      const winner = await this.findIntent(tenantId, dto.intent_id);
      if (winner) return this.replay(winner, digest, grant);
      throw clinicalIntentConflict();
    }
  }

  private findIntent(tenantId: string, intentId: string) {
    return this.prisma.clinic_visit_intents.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
      select: {
        organization_id: true,
        visit_id: true,
        operation: true,
        actor_id: true,
        effect_digest: true,
      },
    });
  }

  /**
   * A prior ledger row is this create's replay only when the operation, the
   * actor, the school leaf and the effect digest all match. The stored
   * encounter is re-read under tenant, leaf and learner predicates.
   */
  private async replay(
    prior: IntentRow,
    digest: string,
    grant: ClinicalLearnerGrantInput,
  ): Promise<ClinicalEncounterCreateResultDto> {
    if (
      prior.operation !== ENCOUNTER_CREATE_OPERATION ||
      prior.actor_id !== grant.actorId ||
      prior.organization_id !== grant.organizationId ||
      prior.effect_digest !== digest
    ) {
      throw clinicalIntentConflict();
    }
    const row = await this.prisma.clinic_visits.findFirst({
      where: {
        id: prior.visit_id,
        tenant_id: grant.tenantId,
        organization_id: grant.organizationId,
        student_id: grant.learnerId,
        restricted_at: null,
      },
    });
    if (!row) throw clinicalNotFound();
    return toEncounterCreateResult(row, true);
  }

  private write(
    grant: ClinicalLearnerGrantInput,
    consentPolicyVersionId: string,
    digest: string,
    dto: ClinicalCreateEncounterDto,
  ) {
    const { tenantId, organizationId, actorId } = grant;
    const items = clinicalItemsFromFields(dto);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.clinic_visits.create({
        data: encounterCreateData(grant, consentPolicyVersionId, dto),
      });
      await writeClinicVisitItems(tx, tenantId, organizationId, row.id, items);
      await tx.clinic_visit_versions.create({
        data: encounterVersionData(
          grant,
          row,
          dto,
          digest,
          consentPolicyVersionId,
        ),
      });
      await tx.clinic_visit_intents.create({
        data: encounterIntentData(grant, row.id, dto.intent_id, digest),
      });
      // FR-012: the audit fact names the operation and version, no content.
      await auditClinicalFact(tx, {
        tenantId,
        organizationId,
        actorId,
        action: 'CREATE',
        resourceType: 'ClinicalEncounter',
        resourceId: row.id,
        changes: { operation: 'clinical-encounter.create', version_no: 1 },
      });
      return row;
    });
  }
}
