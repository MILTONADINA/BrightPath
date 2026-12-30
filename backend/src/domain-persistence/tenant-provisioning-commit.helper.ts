import type { AuditService } from '../audit/audit.service';
import type { IdentityCeremonyConfig } from '../identity/identity-ceremony.config';
import type { InvitationPolicyPorts } from '../identity/identity-invitation.ports';
import type { PrismaService } from '../prisma/prisma.service';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';
import { writeProvisioningAggregate } from './tenant-provisioning-aggregate.helper';
import {
  consumeProvisioningElevation,
  type ProvisioningElevationUse,
} from './tenant-provisioning-elevation.helper';
import {
  writeOwnerInvitation,
  type WrittenOwnerInvitation,
} from './tenant-provisioning-owner-invitation.helper';
import type { ProvisioningTrial } from './tenant-provisioning-trial.port';

export interface ProvisioningCommitInput {
  intentRowId: string;
  dto: DomainPersistenceProvisionTenantDto;
  preset: { id: string; currency: string; timezone: string };
  operatorId: string;
  now: Date;
  config: IdentityCeremonyConfig;
  elevation?: ProvisioningElevationUse;
}

export interface ProvisioningCommit {
  tenantId: string;
  organizationId: string;
  invitation: WrittenOwnerInvitation;
}

/**
 * BP-TENANT-PROVISION-001 / BP-BLUEPRINT-0084-R01-AC-001: the aggregate
 * (tenant, leaf organization, school, intent COMMITTED), the pending
 * bootstrap-owner invitation (row and its issue audit fact) and the
 * provisioning audit fact are written in ONE transaction. A failure at any
 * write rolls every one of them back, so nothing remains and a retry of the
 * same intent re-runs one coherent bootstrap. The invitation token leaves this
 * function only for the post-commit delivery; it is never persisted in clear.
 */
export function commitProvisioning(
  prisma: Pick<PrismaService, '$transaction'>,
  audit: Pick<AuditService, 'logAwait'>,
  ports: InvitationPolicyPorts,
  input: ProvisioningCommitInput,
  startTrial?: ProvisioningTrial,
): Promise<ProvisioningCommit> {
  return prisma.$transaction(async (tx) => {
    await consumeProvisioningElevation(tx, input.elevation, input.dto);
    const aggregate = await writeProvisioningAggregate(tx, {
      intentRowId: input.intentRowId,
      intentId: input.dto.intent_id,
      dto: input.dto,
      preset: input.preset,
    });
    const leaf = aggregate.organizationIds[0];
    // Ledger BM-262: the trial commits or rolls back with the school.
    await startTrial?.(tx, {
      tenantId: aggregate.tenantId,
      organizationId: leaf,
      operatorId: input.operatorId,
    });
    const invitation = await writeOwnerInvitation(tx, ports, {
      tenantId: aggregate.tenantId,
      organizationId: leaf,
      operatorId: input.operatorId,
      intentId: input.dto.intent_id,
      contactEmail: input.dto.owner_contact_email,
      now: input.now,
      config: input.config,
    });
    await audit.logAwait(
      {
        tenantId: aggregate.tenantId,
        userId: input.operatorId,
        action: 'CREATE',
        resourceType: 'TenantProvisioning',
        resourceId: input.intentRowId,
        changes: {
          intent_id: input.dto.intent_id,
          topology: input.dto.topology,
          owner_invitation_id: invitation.invitationId,
        },
      },
      { tx },
    );
    return { tenantId: aggregate.tenantId, organizationId: leaf, invitation };
  });
}
