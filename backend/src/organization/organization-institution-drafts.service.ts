import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  INSTITUTION_SETUP_CAPABILITIES as CAP,
  INSTITUTION_SETUP_OPERATION_ROW as ROW,
  type InstitutionSetupCapability,
} from '../common/capabilities/institution-model-setup.capabilities';
import { beforeWrite } from '../common/errors/before-write.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  INSTITUTION_ACTIVATION_SOURCE,
  type InstitutionActivationSource,
  assertInstitutionOperationAdmitted,
} from './organization-activation-applicability.helper';
import {
  INSTITUTION_SETUP_AUTHORITY,
  type InstitutionSetupAuthority,
} from './organization-institutions-authority';
import type { InstitutionType } from './organization-institutions-taxonomy.constants';
import {
  type SetupActor,
  loadLeaf,
  semanticDigest,
} from './organization-institutions-scope.helper';
import {
  assertAny,
  lockSchoolAndAssertDuty,
} from './organization-institution-duty.helper';
import {
  policyDraftView,
  taxonomyDraftView,
} from './organization-institution-draft-view.helper';
import { policyContent } from './organization-institution-draft-rules.helper';
import {
  NEWEST_DRAFT,
  NEWEST_VERSION,
  savePolicyDraft,
  saveTaxonomyDraft,
} from './organization-institution-draft-write.helper';
import type {
  InstitutionModelDraftPolicyDto,
  InstitutionModelDraftTaxonomyDto,
} from './dto/organization-institution-drafts.dto';

/**
 * Feature 62 IS-AC1..7: one holder saves a draft; publishing it is another
 * person's act (organization-institution-publications.service.ts). Drafts are
 * append-only and only the newest one against the current version is offered.
 */
@Injectable()
export class OrganizationInstitutionDraftsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(INSTITUTION_SETUP_AUTHORITY)
    private readonly authority: InstitutionSetupAuthority,
    @Inject(INSTITUTION_ACTIVATION_SOURCE)
    private readonly activation: InstitutionActivationSource,
  ) {}

  /** Admission, the live grant and the leaf: all before any write. */
  private enter(
    actor: SetupActor,
    organizationId: string,
    capabilities: InstitutionSetupCapability[],
    institutionType?: InstitutionType,
  ): Promise<{ tenant_id: string; organization_id: string }> {
    return beforeWrite(async () => {
      const [capability, ...others] = capabilities;
      assertInstitutionOperationAdmitted(
        { operation: capability, rowId: ROW[capability], institutionType },
        this.activation,
        organizationId,
      );
      await assertAny(
        this.authority,
        actor,
        organizationId,
        capability,
        others,
      );
      await loadLeaf(this.prisma, { ...actor, organizationId });
      return { tenant_id: actor.tenantId, organization_id: organizationId };
    });
  }

  async draftPolicy(
    actor: SetupActor,
    organizationId: string,
    dto: InstitutionModelDraftPolicyDto,
  ) {
    await this.enter(actor, organizationId, [CAP.POLICY_PUBLISH]);
    const content = await beforeWrite(() =>
      Promise.resolve(policyContent(dto)),
    );
    const digest = semanticDigest(`${CAP.POLICY_PUBLISH}.draft`, {
      actor: actor.userId,
      organization_id: organizationId,
      base_version_no: dto.base_version_no,
      content: JSON.stringify(content),
    });
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, actor, CAP.POLICY_PUBLISH, organizationId);
      return savePolicyDraft(tx, {
        ctx: { ...actor, organizationId },
        intentId: dto.intent_id,
        base: dto.base_version_no,
        digest,
        content,
      });
    });
  }

  async draftTaxonomy(
    actor: SetupActor,
    organizationId: string,
    dto: InstitutionModelDraftTaxonomyDto,
  ) {
    await this.enter(
      actor,
      organizationId,
      [CAP.TAXONOMY_APPEND],
      dto.institution_type,
    );
    const content = {
      institution_type: dto.institution_type,
      local_label: dto.local_label ?? null,
    };
    const digest = semanticDigest(`${CAP.TAXONOMY_APPEND}.draft`, {
      actor: actor.userId,
      organization_id: organizationId,
      base_version_no: dto.base_version_no,
      ...content,
    });
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, actor, CAP.TAXONOMY_APPEND, organizationId);
      return saveTaxonomyDraft(tx, {
        ctx: { ...actor, organizationId },
        intentId: dto.intent_id,
        base: dto.base_version_no,
        digest,
        content,
      });
    });
  }

  async latestPolicyDraft(actor: SetupActor, organizationId: string) {
    const scope = await this.enter(actor, organizationId, [
      CAP.POLICY_PUBLISH,
      CAP.POLICY_READ,
    ]);
    const [draft, version] = await Promise.all([
      this.prisma.institution_policy_drafts.findFirst({
        where: scope,
        ...NEWEST_DRAFT,
      }),
      this.prisma.institution_policy_versions.findFirst({
        where: scope,
        ...NEWEST_VERSION,
      }),
    ]);
    const open = draft?.base_version_no === (version?.version_no ?? 0);
    return { draft: draft && open ? policyDraftView(draft) : null };
  }

  async latestTaxonomyDraft(actor: SetupActor, organizationId: string) {
    const scope = await this.enter(actor, organizationId, [
      CAP.TAXONOMY_APPEND,
      CAP.TAXONOMY_READ,
    ]);
    const [draft, version] = await Promise.all([
      this.prisma.institution_taxonomy_drafts.findFirst({
        where: scope,
        ...NEWEST_DRAFT,
      }),
      this.prisma.institution_taxonomy_versions.findFirst({
        where: scope,
        ...NEWEST_VERSION,
      }),
    ]);
    const open = draft?.base_version_no === (version?.version_no ?? 0);
    return { draft: draft && open ? taxonomyDraftView(draft) : null };
  }

  private lock(
    tx: Prisma.TransactionClient,
    actor: SetupActor,
    capability: InstitutionSetupCapability,
    organizationId: string,
  ) {
    return lockSchoolAndAssertDuty(
      tx,
      this.authority,
      actor,
      capability,
      organizationId,
    );
  }
}
