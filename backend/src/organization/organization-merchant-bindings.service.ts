import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  AUTHORITY_SCHEMA,
  type AuthorityActor,
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertLeafAuthority,
  auditAuthority,
  authorityDigest,
  authorityError,
  authorizedLeafIds,
  isProviderOperationAdmitted,
  isSerializationConflict,
} from '../common/capabilities/institution-model-authority.capabilities';
import {
  MERCHANT_BINDING_SELECT as SELECT,
  bindingIntact,
  merchantBindingDigest,
  projectBinding,
} from './organization-merchant-binding.helper';
import {
  InstitutionModelMerchantBindingApproveDto,
  InstitutionModelMerchantBindingProposeDto,
  InstitutionModelOptionalLeafPageQueryDto,
  InstitutionModelRevocationDto,
} from './dto/organization-authority.dto';

/**
 * FR-013 / FR-014: a merchant binding is configured by an independently
 * authorized transition. A maker proposes; a DIFFERENT principal holding the
 * approve grant on the same exact leaf approves the exact reviewed digest.
 * Activation and revocation are compare-and-set on state, so a substituted
 * proposal or a revocation raced before activation leaves only the reviewed
 * binding effective. A group directory entry, a staff assignment or a payment
 * initiation never creates this authority.
 */
@Injectable()
export class OrganizationMerchantBindingsService {
  constructor(private readonly prisma: PrismaService) {}

  async propose(actor: AuthorityActor, dto: InstitutionModelMerchantBindingProposeDto) {
    const leaf = dto.organization_id;
    const requestDigest = authorityDigest({
      organization_id: leaf, provider_operation_id: dto.provider_operation_id, environment: dto.environment,
      merchant_owner_ref: dto.merchant_owner_ref, merchant_account_ref: dto.merchant_account_ref,
    });
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(this.prisma, actor, leaf, OPS.MERCHANT_BINDING_PROPOSE);
      if (!isProviderOperationAdmitted(dto.provider_operation_id)) {
        throw authorityError('PROVIDER_OPERATION_NOT_ADMITTED', 'That provider operation is not admitted');
      }
      const prior = await this.prisma.merchant_bindings.findFirst({
        where: { tenant_id: actor.tenantId, organization_id: leaf, intent_id: dto.intent_id },
        select: { ...SELECT, intent_digest: true },
      });
      if (prior) {
        if (prior.intent_digest !== requestDigest) throw authorityError('INTENT_CONFLICT', 'Intent already used for a different request');
        return projectBinding(prior);
      }
      const id = randomUUID();
      const identity = {
        binding_id: id, organization_id: leaf, provider_operation_id: dto.provider_operation_id,
        environment: dto.environment, merchant_owner_ref: dto.merchant_owner_ref, merchant_account_ref: dto.merchant_account_ref,
      };
      return this.prisma.$transaction(async (tx) => {
        const row = await tx.merchant_bindings.create({
          data: {
            id, tenant_id: actor.tenantId, organization_id: leaf, provider_operation_id: dto.provider_operation_id,
            environment: dto.environment, merchant_owner_ref: dto.merchant_owner_ref, merchant_account_ref: dto.merchant_account_ref,
            state: 'proposed', binding_digest: merchantBindingDigest(identity), proposed_by: actor.userId,
            intent_id: dto.intent_id, intent_digest: requestDigest,
          },
          select: SELECT,
        });
        await auditAuthority(tx, actor, leaf, 'merchant.binding.proposed', 'merchant_binding', id, {
          provider_operation_id: dto.provider_operation_id, environment: dto.environment,
        });
        return projectBinding(row);
      });
    });
  }

  async approve(actor: AuthorityActor, id: string, dto: InstitutionModelMerchantBindingApproveDto) {
    const leaf = dto.organization_id;
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(this.prisma, actor, leaf, OPS.MERCHANT_BINDING_APPROVE);
      const row = await this.load(actor, leaf, id);
      if (row.state === 'active' && row.approval_intent_id === dto.intent_id) return projectBinding(row);
      if (row.proposed_by === actor.userId) {
        throw authorityError('SELF_APPROVAL', 'The maker of a binding cannot approve it');
      }
      if (row.state !== 'proposed') throw authorityError('BINDING_NOT_PROPOSED', 'Only a proposed binding can be approved');
      if (dto.reviewed_digest !== row.binding_digest || !bindingIntact(row)) {
        throw authorityError('BINDING_SUBSTITUTED', 'The binding differs from the one reviewed');
      }
      if (!dto.owner_verified || !dto.owner_verification_ref) {
        throw authorityError('UNVERIFIED_OWNER', 'Merchant owner verification evidence is required');
      }
      const scope = { tenant_id: actor.tenantId, organization_id: leaf };
      try {
        return await this.prisma.$transaction(async (tx) => {
          const now = new Date();
          // Supersede first (one-active unique index); a failed CAS below rolls it back.
          await tx.merchant_bindings.updateMany({
            where: { ...scope, provider_operation_id: row.provider_operation_id, state: 'active', id: { not: id } },
            data: { state: 'superseded', effective_to: now, updated_at: now },
          });
          const moved = await tx.merchant_bindings.updateMany({
            where: { ...scope, id, state: 'proposed', binding_digest: dto.reviewed_digest, revoked_at: null },
            data: {
              state: 'active', approved_by: actor.userId, approved_at: now, effective_from: now,
              owner_verification_ref: dto.owner_verification_ref, approval_intent_id: dto.intent_id, updated_at: now,
            },
          });
          if (moved.count !== 1) throw authorityError('BINDING_NOT_PROPOSED', 'The binding changed or was revoked before activation');
          await auditAuthority(tx, actor, leaf, 'merchant.binding.configured', 'merchant_binding', id, {
            provider_operation_id: row.provider_operation_id, environment: row.environment,
          });
          return projectBinding(await this.load(actor, leaf, id, tx));
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (isSerializationConflict(error)) throw authorityError('CONCURRENT_CHANGE', 'A concurrent binding change won; reload and review again');
        throw error;
      }
    });
  }

  async revoke(actor: AuthorityActor, id: string, dto: InstitutionModelRevocationDto) {
    const leaf = dto.organization_id;
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(this.prisma, actor, leaf, OPS.MERCHANT_BINDING_REVOKE);
      const row = await this.load(actor, leaf, id);
      if (row.state === 'revoked') {
        if (row.revocation_intent_id === dto.intent_id) return projectBinding(row);
        throw authorityError('BINDING_ALREADY_REVOKED', 'Binding is already revoked');
      }
      return this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const moved = await tx.merchant_bindings.updateMany({
          where: { id, tenant_id: actor.tenantId, organization_id: leaf, state: { in: ['proposed', 'active'] } },
          data: {
            state: 'revoked', revoked_at: now, revoked_by: actor.userId, revocation_reason: dto.reason,
            revocation_intent_id: dto.intent_id, effective_to: now, updated_at: now,
          },
        });
        if (moved.count !== 1) throw authorityError('BINDING_ALREADY_REVOKED', 'Binding is no longer revocable');
        await auditAuthority(tx, actor, leaf, 'merchant.binding.revoked', 'merchant_binding', id, { prior_state: row.state });
        return projectBinding(await this.load(actor, leaf, id, tx));
      });
    });
  }

  /** FR-009: only leaves with an explicit read grant; others are absent, not counted. */
  async list(actor: AuthorityActor, query: InstitutionModelOptionalLeafPageQueryDto) {
    const limit = query.limit ?? 25;
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      let leaves = await authorizedLeafIds(this.prisma, actor, OPS.MERCHANT_BINDING_READ);
      if (query.organization_id) leaves = leaves.filter((leaf) => leaf === query.organization_id);
      if (leaves.length === 0) return { data: [], meta: { total: 0, limit, hasMore: false, nextCursor: null } };
      const where = { tenant_id: actor.tenantId, organization_id: { in: leaves } };
      const [rows, total] = await Promise.all([
        this.prisma.merchant_bindings.findMany({
          where: { ...where, ...(query.after ? { id: { gt: query.after } } : {}) },
          select: SELECT, orderBy: { id: 'asc' }, take: limit + 1,
        }),
        this.prisma.merchant_bindings.count({ where }),
      ]);
      const page = toIdCursorPage(rows, limit, total);
      return { data: page.data.map(projectBinding), meta: page.meta };
    });
  }

  private async load(actor: AuthorityActor, leaf: string, id: string, db: Pick<Prisma.TransactionClient, 'merchant_bindings'> = this.prisma) {
    const row = await db.merchant_bindings.findFirst({
      where: { id, tenant_id: actor.tenantId, organization_id: leaf },
      select: SELECT,
    });
    if (!row) throw new NotFoundException('Merchant binding not found');
    return row;
  }
}
