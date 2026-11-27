import { createHash } from 'node:crypto';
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
import {
  intentReused,
  requestDigest,
} from './domain-persistence-identity.helper';
import type {
  DomainPersistenceProvisionResultView,
  DomainPersistenceProvisionTenantDto,
} from './dto/domain-persistence-provision.dto';
import {
  requireCountryPreset,
  writeProvisioningAggregate,
} from './tenant-provisioning-aggregate.helper';
import {
  abandonProvisioningIntent,
  createProvisioningIntent,
  failProvisioningIntent,
  findProvisioningIntent,
  intentExpired,
  provisioningSubjectConflict,
  provisioningView,
} from './tenant-provisioning-intent.helper';
import {
  PROVISIONING_SUBJECT_VERIFIER,
  type ProvisioningSubjectVerifier,
} from './tenant-provisioning-verifier';
import { assertTenantAcceptsNewEffects } from './tenant-effect-gate.helper';
import { assertProvisioningInput } from './tenant-provisioning-input.helper';

/**
 * BP-TENANT-PROVISION-001 (feature 14): reconcile one verified provider
 * subject into one standalone tenant aggregate in one idempotent transition.
 * Operator-only; the subject comes only from the verified proof, so a
 * caller-selected subject, role or owner cannot reach the aggregate.
 * FR-011: a replay against a tenant that has since been archived is refused
 * (no new effect on an archived tenant). FR-003: an intent is disclosed only
 * to a principal holding the PROVISIONING closed class.
 */
@Injectable()
export class TenantProvisioningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(PROVISIONING_SUBJECT_VERIFIER)
    private readonly verifier: ProvisioningSubjectVerifier,
  ) {}

  async provision(
    operatorId: string,
    dto: DomainPersistenceProvisionTenantDto,
  ): Promise<DomainPersistenceProvisionResultView> {
    // 0467-R01 / 0105-R01: privilege injection and invalid profile, before any read or write.
    assertProvisioningInput(dto);
    const { subject } = await this.verifier.verify(dto.provider_subject_proof);
    if (!SUPPORTED_PROVISIONING_TOPOLOGIES.includes(dto.topology)) {
      throw new DomainException(
        ErrorCode.TENANT_PROVISION_PROFILE_INVALID,
        'Only the standalone topology can be provisioned',
      );
    }
    // Invalid profile input is refused before any write: no guessed profile.
    const preset = await requireCountryPreset(this.prisma, dto.country_code);
    const subjectHash = createHash('sha256').update(subject).digest('hex');
    // The proof is not part of the digest: a re-issued proof for the same
    // subject and profile is the same request.
    const digest = requestDigest({
      country_code: dto.country_code,
      institution_type: dto.institution_type,
      institution_name: dto.institution_name,
      legal_ack: dto.legal_ack,
      topology: dto.topology,
      subjectHash,
    });
    const now = new Date();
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
      return provisioningView(existing);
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
    if (intent.state === 'COMMITTED') return provisioningView(intent);
    try {
      await this.prisma.$transaction(async (tx) => {
        const aggregate = await writeProvisioningAggregate(tx, {
          intentRowId: intent.id,
          intentId: dto.intent_id,
          subject,
          dto,
          preset,
          operatorId,
        });
        await this.audit.logAwait(
          {
            tenantId: aggregate.tenantId,
            userId: operatorId,
            action: 'CREATE',
            resourceType: 'TenantProvisioning',
            resourceId: intent.id,
            changes: { intent_id: dto.intent_id, topology: dto.topology },
          },
          { tx },
        );
      });
    } catch (error) {
      // A concurrent duplicate of the same intent that already committed
      // (slug/intent uniqueness) answers the one committed outcome.
      const settled = await findProvisioningIntent(this.prisma, dto.intent_id);
      if (settled?.state === 'COMMITTED') return provisioningView(settled);
      await failProvisioningIntent(this.prisma, intent.id, error);
      throw error;
    }
    const committed = await findProvisioningIntent(this.prisma, dto.intent_id);
    return provisioningView(committed ?? intent);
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
    if (intentExpired(intent, new Date())) {
      return provisioningView(
        await abandonProvisioningIntent(this.prisma, intent),
      );
    }
    return provisioningView(intent);
  }
}
