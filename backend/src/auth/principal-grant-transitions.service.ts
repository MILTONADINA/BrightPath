import { Injectable, Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { type GrantManagementAction } from '../common/capabilities/principal-capabilities.capabilities';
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
import {
  authorizeOnGrantFor,
  transitionInput,
} from './principal-grant-authorize.helper';
import { canonicalActor } from './canonical-ids.helper';
import { assertReinstatementDuties } from './principal-grant-transitions.service-duty.helper';
import { refusingNominations } from './principal-grant-transitions.service-nomination.helper';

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
    const deps = { grants: this.grants, logger: this.logger };
    return refusingNominations(
      () => authorizeOnGrantFor(deps, store, actor, grantId, action, now),
      () => store.findGrant(actor.tenantId, grantId),
      this.logger,
    );
  }

  private input(
    actor: PrincipalActor,
    grant: GrantRecord,
    dto: { intent_id: string; expected_version: number; reason?: string },
    digest: string,
    now: Date,
  ): TransitionInput {
    return transitionInput(actor, grant, dto, digest, now);
  }

  async revoke(
    actor: PrincipalActor,
    grantId: string,
    dto: PrincipalCapabilitiesRevokeGrantDto,
  ) {
    const digest = requestDigest({ grantId, ...dto, action: 'revoke' });
    return this.grants.store().transaction(async (s) => {
      const replay = await replayTransition(
        s,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (replay) return replay;
      const now = new Date();
      const grant = await this.authorizeOnGrant(
        s,
        actor,
        grantId,
        'revoke',
        now,
      );
      return applyRevocation(
        s,
        this.input(actor, grant, dto, digest, now),
        toDate(dto.effective_at),
      );
    });
  }

  async reinstate(
    caller: PrincipalActor,
    grantId: string,
    dto: PrincipalCapabilitiesReinstateGrantDto,
  ) {
    const actor = canonicalActor(caller);
    if (actor.impersonated)
      refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
    const digest = requestDigest({ grantId, ...dto, action: 'reinstate' });
    return this.grants.store().transaction(async (s) => {
      const replay = await replayTransition(
        s,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (replay) return replay;
      const now = new Date();
      const grant = await this.authorizeOnGrant(
        s,
        actor,
        grantId,
        'reinstate',
        now,
      );
      if (grant.principal_id === actor.principalId) {
        refuse(
          ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
          'You cannot reinstate your own access',
        );
      }
      const delegable = await this.grants.delegableSet(
        actor,
        grant.scope_kind,
        grant.organization_id,
        s,
        now,
      );
      if (delegable.authorityStamp !== dto.grantor_authority_stamp) {
        refuse(
          ErrorCode.ACCESS_GRANT_STALE_GRANTOR,
          'Your own access changed; reload and retry',
        );
      }
      await s.lockPerson(actor.tenantId, grant.principal_id);
      await assertReinstatementDuties(s, grant, now);
      return applyReinstatement(
        s,
        this.input(actor, grant, dto, digest, now),
        toDate(dto.effective_to),
      );
    });
  }

  async narrow(
    caller: PrincipalActor,
    grantId: string,
    dto: PrincipalCapabilitiesNarrowGrantDto,
  ) {
    const actor = canonicalActor(caller);
    const digest = requestDigest({ grantId, ...dto, action: 'narrow' });
    return this.grants.store().transaction(async (s) => {
      const replay = await replayTransition(
        s,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (replay) return replay;
      const now = new Date();
      const grant = await this.authorizeOnGrant(
        s,
        actor,
        grantId,
        'narrow',
        now,
      );
      if (grant.principal_id === actor.principalId) {
        refuse(
          ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
          'Ask another administrator to change your own access',
        );
      }
      return applyNarrowing(s, this.input(actor, grant, dto, digest, now), {
        operations: dto.operations,
        purposes: dto.purposes,
        forbidden_purposes: dto.forbidden_purposes,
        effective_to:
          dto.effective_to === undefined ? undefined : toDate(dto.effective_to),
        effective_at: toDate(dto.effective_at),
      });
    });
  }
}
