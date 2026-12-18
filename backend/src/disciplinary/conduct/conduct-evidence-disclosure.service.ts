import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { conductPurposeCapability } from '../../common/capabilities/conduct-due-process.capabilities';
import { runConductGate } from './conduct-intake.helper';
import { assertEvidenceDisclosable } from './conduct-evidence-custody.policy';
import {
  MAX_CUSTODY_PAGE,
  loadChain,
  loadScopedEvidenceItem,
  resolveEvidenceScope,
  toPolicyChain,
} from './conduct-evidence-custody.helper';
import {
  ConductPartition,
  CONDUCT_PARTITIONS,
} from './conduct-disclosure.policy';
import {
  PurposeGrant,
  resolvePartitionAccess,
} from './conduct-partition-grant.policy';
import { assertEvidenceNotSealed } from './conduct-retention-seal.helper';

/**
 * FR-005 / FR-008: protected evidence is disclosed only to a principal holding an
 * exact, current protected_evidence grant in the item's tenant and school, on an
 * intact chain, for a non-quarantined object at its current digest.
 */
@Injectable()
export class ConductEvidenceDisclosureService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Protected evidence disclosure. Without the exact current protected_evidence
   * grant the caller is refused (403) before any chain detail is read.
   */
  async disclose(
    tenantId: string,
    principalId: string,
    evidenceId: string,
    presentedDigest: string,
    now: Date = new Date(),
  ): Promise<{ evidence_id: string; object_digest: string }> {
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      principalId,
      DISCIPLINE_READ_ROLES,
    );
    const item = await loadScopedEvidenceItem(
      this.prisma,
      tenantId,
      scope,
      evidenceId,
    );
    const grants = await this.prisma.conduct_purpose_grants.findMany({
      where: {
        tenant_id: tenantId,
        principal_id: principalId,
        organization_id: item.organization_id,
      },
      select: {
        partition: true,
        principal_id: true,
        tenant_id: true,
        organization_id: true,
        expires_at: true,
      },
      take: MAX_CUSTODY_PAGE,
    });
    const decision = resolvePartitionAccess({
      principalId,
      tenantId,
      organizationId: item.organization_id,
      requested: [...CONDUCT_PARTITIONS] as ConductPartition[],
      grants: grants.map((g): PurposeGrant => ({
        partition: g.partition as ConductPartition,
        principalId: g.principal_id,
        tenantId: g.tenant_id,
        organizationId: g.organization_id,
        expiresAt: g.expires_at ? g.expires_at.toISOString() : null,
      })),
      at: now,
    });
    const purposeGranted = decision.granted.includes('protected_evidence');
    if (!purposeGranted) {
      throw new ForbiddenException({
        code: 'PURPOSE_NOT_GRANTED',
        capability: conductPurposeCapability('protected_evidence'),
        message: 'Evidence is not disclosed through general incident access',
      });
    }

    await assertEvidenceNotSealed(
      this.prisma,
      tenantId,
      item.organization_id,
      item.id,
    );
    const chain = await loadChain(this.prisma, tenantId, item.id);
    runConductGate(() =>
      assertEvidenceDisclosable({
        purposeGranted,
        chain: toPolicyChain(chain),
        presentedDigest,
      }),
    );
    await this.prisma.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: principalId,
        action: 'conduct.evidence.disclosed',
        resource_type: 'conduct_evidence_item',
        resource_id: item.id,
        school_id: item.organization_id,
        status: 'success',
      },
    });
    return { evidence_id: item.id, object_digest: presentedDigest };
  }
}
