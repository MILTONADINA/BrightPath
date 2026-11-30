import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  decideProvisioning,
  SUPPORTED_PROVISIONING_TOPOLOGIES,
  type ProvisioningState,
} from '../common/graph-domain-persistence-policy-helper';
import {
  discloseCatalogueRow,
  type CataloguePrincipal,
} from '../common/domain-persistence-review/disclosure-wiring.helper';
import { requireIdentityCeremonyConfig } from '../identity/identity-ceremony.config';
import {
  INVITATION_POLICY_PORTS,
  type InvitationPolicyPorts,
} from '../identity/identity-invitation.ports';
import {
  intentReused,
  requestDigest,
} from './domain-persistence-identity.helper';
import type {
  DomainPersistenceProvisionResultView,
  DomainPersistenceProvisionTenantDto,
} from './dto/domain-persistence-provision.dto';
import { requireCountryPreset } from './tenant-provisioning-aggregate.helper';
import { commitProvisioning } from './tenant-provisioning-commit.helper';
import {
  abandonProvisioningIntent,
  createProvisioningIntent,
  failProvisioningIntent,
  findProvisioningIntent,
  intentExpired,
  provisioningSubjectConflict,
  provisioningView,
  type IntentRow,
} from './tenant-provisioning-intent.helper';
import {
  bootstrapOwnerHash,
  bootstrapOwnerView,
  deliverOwnerInvitation,
} from './tenant-provisioning-owner-invitation.helper';
import { assertProvisioningOperator } from './tenant-provisioning-operator.helper';
import { assertTenantAcceptsNewEffects } from './tenant-effect-gate.helper';
import { assertProvisioningInput } from './tenant-provisioning-input.helper';

/**
 * BP-TENANT-PROVISION-001 (feature 14 FR-013; CTO decision 2026-11-28 under
 * OWNER-INVITE-001): one idempotent transition creates the standalone tenant
 * aggregate, ONE pending bootstrap-owner invitation and the audit fact in one
 * transaction. No provider subject is taken from the request and no principal
 * or grant exists until the invitation is accepted, where the subject is
 * verified and bound. Operator-only (catalogue + live PLATFORM grant).
 * FR-011: a replay against a since-archived tenant is refused. FR-003: an
 * intent is disclosed only to a principal holding the PROVISIONING class.
 */
@Injectable()
export class TenantProvisioningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(INVITATION_POLICY_PORTS)
    private readonly ports: InvitationPolicyPorts,
  ) {}

  async provision(
    operatorId: string,
    dto: DomainPersistenceProvisionTenantDto,
  ): Promise<DomainPersistenceProvisionResultView> {
    // 0467-R01 / 0105-R01: privilege injection and invalid profile, before any read or write.
    assertProvisioningInput(dto);
    if (!SUPPORTED_PROVISIONING_TOPOLOGIES.includes(dto.topology)) {
      throw new DomainException(
        ErrorCode.TENANT_PROVISION_PROFILE_INVALID,
        'Only the standalone topology can be provisioned',
      );
    }
    const now = new Date();
    await assertProvisioningOperator(this.prisma, operatorId, now);
    // Validated ceremony config (expiry) and a known country, before any write.
    const config = requireIdentityCeremonyConfig();
    const preset = await requireCountryPreset(this.prisma, dto.country_code);
    const subjectHash = bootstrapOwnerHash(dto.owner_contact_email);
    const digest = requestDigest({
      country_code: dto.country_code,
      institution_type: dto.institution_type,
      institution_name: dto.institution_name,
      legal_ack: dto.legal_ack,
      topology: dto.topology,
      subjectHash,
    });
    const existing = await findProvisioningIntent(this.prisma, dto.intent_id);
    const decision = decideProvisioning(
      existing && {
        state: existing.state as ProvisioningState,
        subjectHash: existing.provider_subject_hash,
        requestDigest: existing.request_digest,
      },
      { subjectHash, requestDigest: digest },
    );
    if (decision.action === 'REFUSE') {
      if (decision.reason === 'REQUEST_MISMATCH') throw intentReused();
      throw provisioningSubjectConflict();
    }
    if (existing && decision.action === 'REPLAY') {
      if (existing.tenant_id) {
        await assertTenantAcceptsNewEffects(this.prisma, existing.tenant_id, {
          kind: 'session',
        });
      }
      // A replay returns the first result and issues no second invitation.
      return this.view(existing, dto.intent_id, now);
    }
    if (
      existing &&
      (existing.state === 'ABANDONED' || intentExpired(existing, now))
    ) {
      return provisioningView(
        await abandonProvisioningIntent(this.prisma, existing),
      );
    }
    const intent =
      existing ??
      (await createProvisioningIntent(this.prisma, {
        dto,
        subjectHash,
        digest,
        operatorId,
        now,
      }));
    if (intent.state === 'COMMITTED') {
      return this.view(intent, dto.intent_id, now);
    }
    let commit: Awaited<ReturnType<typeof commitProvisioning>>;
    try {
      commit = await commitProvisioning(this.prisma, this.audit, this.ports, {
        intentRowId: intent.id,
        dto,
        preset,
        operatorId,
        now,
        config,
      });
    } catch (error) {
      // A concurrent duplicate of the same intent that already committed
      // (slug/intent uniqueness) answers the one committed outcome.
      const settled = await findProvisioningIntent(this.prisma, dto.intent_id);
      if (settled?.state === 'COMMITTED') {
        return this.view(settled, dto.intent_id, now);
      }
      await failProvisioningIntent(this.prisma, intent.id, error);
      throw error;
    }
    await deliverOwnerInvitation(
      this.prisma,
      this.ports,
      {
        tenantId: commit.tenantId,
        organizationId: commit.organizationId,
        operatorId,
        contactEmail: dto.owner_contact_email,
      },
      commit.invitation,
    );
    const settled = await findProvisioningIntent(this.prisma, dto.intent_id);
    return this.view(settled ?? intent, dto.intent_id, now);
  }

  async status(
    principal: CataloguePrincipal,
    intentId: string,
  ): Promise<DomainPersistenceProvisionResultView> {
    const row = await findProvisioningIntent(this.prisma, intentId);
    // The class is assigned by the server from the table, never read from input.
    const intent = discloseCatalogueRow(
      'platform.tenants.provision.status',
      'PROVISIONING',
      principal,
      row && { ...row, scopeClass: 'PROVISIONING' as const },
      (disclosed) => disclosed,
      'Provisioning intent',
    );
    const now = new Date();
    if (intentExpired(intent, now)) {
      return provisioningView(
        await abandonProvisioningIntent(this.prisma, intent),
      );
    }
    return this.view(intent, intentId, now);
  }

  private async view(intent: IntentRow, intentId: string, now: Date) {
    const owner = await bootstrapOwnerView(this.prisma, intent, intentId, now);
    return provisioningView(intent, owner);
  }
}
