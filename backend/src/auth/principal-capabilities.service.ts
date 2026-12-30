import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { type GrantScopeKind } from '../common/capabilities/principal-capabilities.capabilities';
import {
  assertCataloguedOperations,
  authorityStamp,
  deriveDelegableSet,
  type DelegableSet,
  type GrantShape,
  refuse,
  requestDigest,
} from './principal-capabilities.helper';
import {
  createPrismaGrantStore,
  type GrantRecord,
  type GrantStore,
} from './principal-grant.store';
import {
  deliverGrantNotification,
  type GrantDeliveryView,
  PRINCIPAL_GRANT_NOTIFIER,
  type PrincipalGrantNotifier,
} from './principal-grant-delivery.helper';
import { type PrincipalActor } from './principal-capabilities.guard';
import { type PrincipalCapabilitiesIssueGrantDto } from './dto/principal-capabilities.dto';
import {
  canonicalActor,
  canonicalPersonId,
  canonicalSchoolId,
} from './canonical-ids.helper';
import { issueGrantIn } from './principal-grant-issue.helper';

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
    @Inject(PRINCIPAL_GRANT_NOTIFIER)
    private readonly notifier: PrincipalGrantNotifier,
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
      if (
        !scopeOrg ||
        !(await store.organizationInTenant(actor.tenantId, scopeOrg))
      ) {
        refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
      }
    }
    const { grants, complete } = await store.findLiveGrantSet({
      tenantId: actor.tenantId,
      principalId: actor.principalId,
      organizationId: scopeOrg,
      at: now,
    });
    // INV-TRUTH-004: a read that hit its row cap is not the grantor's full
    // set, so neither the delegable set nor the stale-grantor stamp may be
    // derived from it. Fail closed: nothing is delegable.
    if (!complete) {
      if (scopeKind === 'SCHOOL')
        refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
      return {
        scopeKind,
        organizationId: scopeOrg,
        authorityStamp: authorityStamp(grants),
        canIssue: false,
        operations: [],
      };
    }
    const result = deriveDelegableSet(grants, {
      tenantId: actor.tenantId,
      grantorId: actor.principalId,
      scopeKind,
      organizationId: scopeOrg,
      at: now,
      mfaVerified: actor.mfaVerified,
    });
    // SEC-069: an existing school with no issue authority is as opaque as an
    // absent or foreign school. An empty 200 would disclose its existence.
    if (scopeKind === 'SCHOOL' && !result.canIssue)
      refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
    return result;
  }

  /** Issues exactly one provenance-bearing grant, or refuses before any grant exists. */
  async issue(
    caller: PrincipalActor,
    body: PrincipalCapabilitiesIssueGrantDto,
  ): Promise<IssuedGrant> {
    // One spelling before the digest, shape and checks (feature-30 FR-034).
    const actor = canonicalActor(caller);
    // The digest tells an absent key from an empty one: add no key.
    const dto = { ...body };
    dto.principal_id = canonicalPersonId(dto.principal_id);
    if (dto.organization_id)
      dto.organization_id = canonicalSchoolId(dto.organization_id);
    if (actor.impersonated)
      refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
    assertCataloguedOperations(dto.operations);
    const digest = requestDigest(dto);
    const now = new Date();
    const shape: GrantShape = {
      scope_kind: dto.scope_kind,
      organization_id:
        dto.scope_kind === 'SCHOOL' ? (dto.organization_id ?? null) : null,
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
      result = await this.store().transaction((s) =>
        this.issueIn(s, actor, dto, shape, digest, now),
      );
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      )
        throw error;
      // A concurrent writer won: the same intent replays, anything else is a typed duplicate.
      const winner = await this.store().findGrantByIntent(
        actor.tenantId,
        dto.intent_id,
      );
      if (winner && winner.request_digest === digest)
        return { grant: winner, replayed: true, delivery: null };
      refuse(
        ErrorCode.ACCESS_GRANT_DUPLICATE,
        'An identical grant already exists',
      );
    }
    if (result.replayed) return { ...result, delivery: null };
    const delivery = await deliverGrantNotification(
      this.prisma,
      this.notifier,
      {
        tenantId: actor.tenantId,
        organizationId: result.grant.organization_id,
        grantId: result.grant.id,
        principalId: result.grant.principal_id,
      },
    );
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
    return issueGrantIn(this, s, actor, dto, shape, digest, now);
  }
}
