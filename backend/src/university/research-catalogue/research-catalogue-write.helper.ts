import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import { isUniqueViolation } from '../university-research-review.helper';
import type { ResearchCatalogueApproverPort } from './research-catalogue-approver.port';
import {
  WITH_REVOCATION,
  activationView,
  auditCatalogueChange,
  catalogueConflict,
  catalogueIntentConflict,
  catalogueNow,
  lockSchoolCatalogue,
  requireCatalogueApprover,
  type CatalogueScope,
} from './research-catalogue.helper';
import type {
  ResearchCatalogueActivateDto,
  ResearchCatalogueRevokeDto,
} from './dto/research-catalogue.dto';

interface Deps {
  readonly prisma: PrismaService;
  readonly approver: ResearchCatalogueApproverPort;
}

/**
 * One catalogue change: approver check (which takes the nomination lock), then
 * the school catalogue lock, in one transaction. A replay is answered only
 * after the caller is checked again.
 */
async function change<T>(
  deps: Deps,
  scope: CatalogueScope,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await deps.prisma.$transaction(async (tx) => {
      await requireCatalogueApprover(deps.approver, scope, tx);
      await lockSchoolCatalogue(tx, scope);
      return work(tx);
    });
  } catch (error) {
    // The same intent raced in from another school of the tenant.
    if (isUniqueViolation(error)) throw catalogueIntentConflict();
    throw error;
  }
}

/** FR-026: one live activation per family and school; versions never reused. */
export function activateFamily(
  deps: Deps,
  scope: CatalogueScope,
  dto: ResearchCatalogueActivateDto,
) {
  const { tenantId, organizationId, userId } = scope;
  const school = { tenant_id: tenantId, organization_id: organizationId };
  const intentId = dto.intent_id.toLowerCase();
  return change(deps, scope, async (tx) => {
    const replayed = await tx.research_family_activations.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
      include: WITH_REVOCATION,
    });
    if (replayed) {
      const same =
        replayed.organization_id === organizationId &&
        replayed.activated_by === userId &&
        replayed.family === dto.family &&
        replayed.profile_version === dto.profile_version &&
        replayed.reason === dto.reason;
      if (!same) throw catalogueIntentConflict();
      return activationView(replayed);
    }
    const now = await catalogueNow(tx);
    const used = await tx.research_family_activations.findFirst({
      where: {
        ...school,
        family: dto.family,
        profile_version: dto.profile_version,
      },
    });
    if (used) {
      throw catalogueConflict(
        'This profile version was already used for this family',
      );
    }
    const live = await tx.research_family_activations.findFirst({
      where: {
        ...school,
        family: dto.family,
        OR: [{ revoked_at: null }, { revoked_at: { gt: now } }],
        research_family_activation_revocations: { is: null },
      },
    });
    if (live) {
      throw catalogueConflict('The family is already active; revoke it first');
    }
    const created = await tx.research_family_activations.create({
      data: {
        ...school,
        family: dto.family,
        profile_version: dto.profile_version,
        activated_at: now,
        activated_by: userId,
        reason: dto.reason,
        intent_id: intentId,
      },
      include: WITH_REVOCATION,
    });
    await auditCatalogueChange(
      tx,
      scope,
      'research.family.activated',
      created,
    );
    return activationView(created);
  });
}

/** FR-027: appends the revocation; the activation row is never written. */
export function revokeActivation(
  deps: Deps,
  scope: CatalogueScope,
  activationId: string,
  dto: ResearchCatalogueRevokeDto,
) {
  const { tenantId, organizationId, userId } = scope;
  const school = { tenant_id: tenantId, organization_id: organizationId };
  const intentId = dto.intent_id.toLowerCase();
  return change(deps, scope, async (tx) => {
    const replayed =
      await tx.research_family_activation_revocations.findFirst({
        where: { tenant_id: tenantId, intent_id: intentId },
      });
    if (
      replayed &&
      !(
        replayed.organization_id === organizationId &&
        replayed.activation_id === activationId &&
        replayed.revoked_by === userId &&
        replayed.reason === dto.reason
      )
    ) {
      throw catalogueIntentConflict();
    }
    const activation = await tx.research_family_activations.findFirst({
      where: { ...school, id: activationId },
      include: WITH_REVOCATION,
    });
    if (!activation) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Research family activation not found',
      );
    }
    if (replayed) return activationView(activation);
    const now = await catalogueNow(tx);
    const ended = activation.revoked_at;
    if (
      activation.research_family_activation_revocations ||
      (ended !== null && ended <= now)
    ) {
      throw catalogueConflict('This activation is already revoked');
    }
    const revocation = await tx.research_family_activation_revocations.create({
      data: {
        ...school,
        activation_id: activationId,
        revoked_by: userId,
        reason: dto.reason,
        intent_id: intentId,
        revoked_at: now,
      },
    });
    await auditCatalogueChange(
      tx,
      scope,
      'research.family.revoked',
      activation,
    );
    return activationView({
      ...activation,
      research_family_activation_revocations: revocation,
    });
  });
}
