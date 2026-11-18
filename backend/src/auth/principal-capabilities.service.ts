import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { type GrantScopeKind } from '../common/capabilities/principal-capabilities.capabilities';
import {
  assertCataloguedOperations,
  assertNoDutyConflict,
  assertWithinCeiling,
  deriveDelegableSet,
  type DelegableSet,
  grantKey,
  type GrantShape,
  refuse,
  requestDigest,
} from './principal-capabilities.helper';
import { createPrismaGrantStore, type GrantRecord, type GrantStore } from './principal-grant.store';
import {
  deliverGrantNotification,
  type GrantDeliveryView,
  PRINCIPAL_GRANT_NOTIFIER,
  type PrincipalGrantNotifier,
} from './principal-grant-delivery.helper';
import { type PrincipalActor } from './principal-capabilities.guard';
import { type PrincipalCapabilitiesIssueGrantDto } from './dto/principal-capabilities.dto';

export interface IssuedGrant {
  grant: GrantRecord;
  replayed: boolean;
  delivery: GrantDeliveryView | null;
}

/** Grant issue and delegable-set derivation (FEATURE-30 US-30.3, FR-009..FR-012). */
@Injectable()
export class PrincipalCapabilitiesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PRINCIPAL_GRANT_NOTIFIER) private readonly notifier: PrincipalGrantNotifier,
  ) {}

  store(): GrantStore {
    return createPrismaGrantStore(this.prisma);
  }

  /** The operations the actor may delegate at this scope, plus the stale-grantor stamp. */
  async delegableSet(
    actor: PrincipalActor,
    scopeKind: GrantScopeKind,
    organizationId: string | null,
    store: GrantStore = this.store(),
    now = new Date(),
  ): Promise<DelegableSet> {
    const scopeOrg = scopeKind === 'SCHOOL' ? organizationId : null;
    if (scopeKind === 'SCHOOL') {
      if (!scopeOrg || !(await store.organizationInTenant(actor.tenantId, scopeOrg))) {
        refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
      }
    }
    const grants = await store.findLiveGrants({
      tenantId: actor.tenantId,
      principalId: actor.principalId,
      organizationId: scopeOrg,
      at: now,
    });
    return deriveDelegableSet(grants, {
      tenantId: actor.tenantId,
      grantorId: actor.principalId,
      scopeKind,
      organizationId: scopeOrg,
      at: now,
      mfaVerified: actor.mfaVerified,
    });
  }

  /** Issues exactly one provenance-bearing grant, or refuses before any grant exists. */
  async issue(actor: PrincipalActor, dto: PrincipalCapabilitiesIssueGrantDto): Promise<IssuedGrant> {
    if (actor.impersonated) refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
    assertCataloguedOperations(dto.operations);
    const digest = requestDigest(dto);
    const now = new Date();
    const shape: GrantShape = {
      scope_kind: dto.scope_kind,
      organization_id: dto.scope_kind === 'SCHOOL' ? dto.organization_id ?? null : null,
      operations: [...new Set(dto.operations)].sort(),
      purposes: [...new Set(dto.purposes ?? [])].sort(),
      forbidden_purposes: [...new Set(dto.forbidden_purposes ?? [])].sort(),
      mfa_condition: dto.mfa_condition,
      delegable: dto.delegable === true,
      effective_from: dto.effective_from ? new Date(dto.effective_from) : now,
      effective_to: dto.effective_to ? new Date(dto.effective_to) : null,
    };
    let result: { grant: GrantRecord; replayed: boolean };
    try {
      result = await this.store().transaction((s) => this.issueIn(s, actor, dto, shape, digest, now));
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      // A concurrent writer won: the same intent replays, anything else is a typed duplicate.
      const winner = await this.store().findGrantByIntent(actor.tenantId, dto.intent_id);
      if (winner && winner.request_digest === digest) return { grant: winner, replayed: true, delivery: null };
      refuse(ErrorCode.ACCESS_GRANT_DUPLICATE, 'An identical grant already exists');
    }
    if (result.replayed) return { ...result, delivery: null };
    const delivery = await deliverGrantNotification(this.prisma, this.notifier, {
      tenantId: actor.tenantId,
      organizationId: result.grant.organization_id,
      grantId: result.grant.id,
      principalId: result.grant.principal_id,
    });
    return { ...result, delivery };
  }

  private async issueIn(
    s: GrantStore,
    actor: PrincipalActor,
    dto: PrincipalCapabilitiesIssueGrantDto,
    shape: GrantShape,
    digest: string,
    now: Date,
  ): Promise<{ grant: GrantRecord; replayed: boolean }> {
    const prior = await s.findGrantByIntent(actor.tenantId, dto.intent_id);
    if (prior) {
      if (prior.request_digest !== digest) {
        throw new ConflictException({ code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' });
      }
      return { grant: prior, replayed: true };
    }
    if (dto.principal_id === actor.principalId) {
      refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'You cannot grant access to yourself');
    }
    const delegable = await this.delegableSet(actor, shape.scope_kind, shape.organization_id, s, now);
    if (delegable.authorityStamp !== dto.grantor_authority_stamp) {
      refuse(ErrorCode.ACCESS_GRANT_STALE_GRANTOR, 'Your own access changed; reload and retry');
    }
    assertWithinCeiling(delegable, shape);
    const live = await s.findLiveGrants({
      tenantId: actor.tenantId,
      principalId: dto.principal_id,
      organizationId: shape.organization_id,
      at: now,
    });
    const conflicts = await s.dutyConflicts(actor.tenantId, shape.organization_id);
    assertNoDutyConflict(conflicts, live.flatMap((g) => g.operations), shape.operations);
    const key = grantKey(dto.principal_id, shape);
    if (live.some((g) => g.grant_key === key)) {
      refuse(ErrorCode.ACCESS_GRANT_DUPLICATE, 'An identical grant already exists');
    }
    const grant = await s.createGrant({
      ...shape,
      tenant_id: actor.tenantId,
      principal_id: dto.principal_id,
      status: 'ACTIVE',
      version: 1,
      parent_grant_id: null,
      granted_by: actor.principalId,
      intent_id: dto.intent_id,
      request_digest: digest,
      grant_key: key,
    });
    await s.appendEvent({
      tenant_id: actor.tenantId,
      organization_id: grant.organization_id,
      grant_id: grant.id,
      kind: 'ISSUED',
      from_version: null,
      to_version: 1,
      effective_at: shape.effective_from,
      actor_id: actor.principalId,
      intent_id: dto.intent_id,
      request_digest: digest,
      reason: null,
    });
    return { grant, replayed: false };
  }
}
