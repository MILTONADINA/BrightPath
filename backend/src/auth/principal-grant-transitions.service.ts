import { Injectable, Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  GRANT_MANAGEMENT_OPERATION,
  type GrantManagementAction,
} from '../common/capabilities/principal-capabilities.capabilities';
import { evaluatePrincipalAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { refuse, requestDigest } from './principal-capabilities.helper';
import { type GrantRecord, type GrantStore } from './principal-grant.store';
import {
  applyNarrowing,
  applyReinstatement,
  applyRevocation,
  replayTransition,
  type TransitionInput,
} from './principal-grant-transition.helper';
import { type PrincipalActor } from './principal-capabilities.guard';
import { PrincipalCapabilitiesService } from './principal-capabilities.service';
import {
  type PrincipalCapabilitiesNarrowGrantDto,
  type PrincipalCapabilitiesReinstateGrantDto,
  type PrincipalCapabilitiesRevokeGrantDto,
} from './dto/principal-capabilities.dto';

const toDate = (value?: string | null) => (value ? new Date(value) : null);

/** Revoke, reinstate and narrow one grant (FEATURE-30 US-30.4, US-30.5). */
@Injectable()
export class PrincipalGrantTransitionsService {
  private readonly logger = new Logger(PrincipalGrantTransitionsService.name);

  constructor(private readonly grants: PrincipalCapabilitiesService) {}

  /**
   * Loads the target and checks the actor may perform `action` on it. Outside
   * the actor's scope the grant does not exist (non-disclosing 404); inside it,
   * a grant holding anything the actor cannot delegate is refused, so nobody
   * revokes or reinstates access more privileged than their own.
   */
  async authorizeOnGrant(
    store: GrantStore,
    actor: PrincipalActor,
    grantId: string,
    action: GrantManagementAction,
    now: Date,
  ): Promise<GrantRecord> {
    const grant = await store.findGrant(actor.tenantId, grantId);
    if (!grant) refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
    const decision = await evaluatePrincipalAuthority(store, {
      tenantId: actor.tenantId,
      principalId: actor.principalId,
      organizationId: grant.organization_id,
      operationId: GRANT_MANAGEMENT_OPERATION[grant.scope_kind][action],
      at: now,
      context: { path: 'request', mfaVerified: actor.mfaVerified },
    });
    if (!decision.allowed) {
      this.logger.warn(`grant ${action} denied: ${decision.reason}`);
      refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
    }
    const delegable = await this.grants.delegableSet(
      actor,
      grant.scope_kind,
      grant.organization_id,
      store,
      now,
    );
    const ownOps = new Set(delegable.operations.map((o) => o.operationId));
    if (!grant.operations.every((o) => ownOps.has(o))) {
      refuse(ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED, 'This grant exceeds your own authority');
    }
    return grant;
  }

  private input(
    actor: PrincipalActor,
    grant: GrantRecord,
    dto: { intent_id: string; expected_version: number; reason?: string },
    digest: string,
    now: Date,
  ): TransitionInput {
    return {
      tenantId: actor.tenantId,
      actorId: actor.principalId,
      grant,
      expectedVersion: dto.expected_version,
      intentId: dto.intent_id,
      digest,
      reason: dto.reason ?? null,
      now,
    };
  }

  async revoke(actor: PrincipalActor, grantId: string, dto: PrincipalCapabilitiesRevokeGrantDto) {
    const digest = requestDigest({ grantId, ...dto, action: 'revoke' });
    return this.grants.store().transaction(async (s) => {
      const replay = await replayTransition(s, actor.tenantId, dto.intent_id, digest);
      if (replay) return replay;
      const now = new Date();
      const grant = await this.authorizeOnGrant(s, actor, grantId, 'revoke', now);
      return applyRevocation(s, this.input(actor, grant, dto, digest, now), toDate(dto.effective_at));
    });
  }

  async reinstate(actor: PrincipalActor, grantId: string, dto: PrincipalCapabilitiesReinstateGrantDto) {
    if (actor.impersonated) refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
    const digest = requestDigest({ grantId, ...dto, action: 'reinstate' });
    return this.grants.store().transaction(async (s) => {
      const replay = await replayTransition(s, actor.tenantId, dto.intent_id, digest);
      if (replay) return replay;
      const now = new Date();
      const grant = await this.authorizeOnGrant(s, actor, grantId, 'reinstate', now);
      if (grant.principal_id === actor.principalId) {
        refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'You cannot reinstate your own access');
      }
      const delegable = await this.grants.delegableSet(actor, grant.scope_kind, grant.organization_id, s, now);
      if (delegable.authorityStamp !== dto.grantor_authority_stamp) {
        refuse(ErrorCode.ACCESS_GRANT_STALE_GRANTOR, 'Your own access changed; reload and retry');
      }
      return applyReinstatement(s, this.input(actor, grant, dto, digest, now), toDate(dto.effective_to));
    });
  }

  async narrow(actor: PrincipalActor, grantId: string, dto: PrincipalCapabilitiesNarrowGrantDto) {
    const digest = requestDigest({ grantId, ...dto, action: 'narrow' });
    return this.grants.store().transaction(async (s) => {
      const replay = await replayTransition(s, actor.tenantId, dto.intent_id, digest);
      if (replay) return replay;
      const now = new Date();
      const grant = await this.authorizeOnGrant(s, actor, grantId, 'narrow', now);
      if (grant.principal_id === actor.principalId) {
        refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Ask another administrator to change your own access');
      }
      return applyNarrowing(s, this.input(actor, grant, dto, digest, now), {
        operations: dto.operations,
        purposes: dto.purposes,
        forbidden_purposes: dto.forbidden_purposes,
        effective_to: dto.effective_to === undefined ? undefined : toDate(dto.effective_to),
        effective_at: toDate(dto.effective_at),
      });
    });
  }
}
