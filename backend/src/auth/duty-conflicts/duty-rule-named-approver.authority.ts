import { Inject, Injectable, Optional } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { loadSessionElevation } from '../mfa-session-proof.helper';
import { findRecentSessionReauthProof } from '../session-reauth-proof.helper';
import { deriveCredentialChannel } from '../web-credentials/credential-channel';
import { elevationPurposeFor } from '../web-credentials/elevation-purpose-routes';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { holdsLivePlatformOperator } from '../role-grants/role-grant.resolver';
import { lockPlatformGrants } from '../role-grants/platform-grant-revoke.helper';
import { lockSchoolGrants } from '../role-grants/role-grant-rules.helper';
import { holdsCapability } from '../role-grants/school-capability-holding.helper';
import { secondFactorProven } from '../role-grants/stored-school-capability.guard';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import { resolveCeremonyContext } from '../web-ceremonies/ceremony-context.helper';
import { MfaBindingStore } from '../web-ceremonies/mfa-binding.store';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import {
  PurposeElevationVerifier,
  type PurposeElevationRuntime,
} from '../web-credentials/purpose-elevation.helper';
import type { DutyRuleActor } from './duty-rules.types';
import { type Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  DUTY_RULE_APPROVER_FAMILY,
  type DutyRuleAuthority,
} from './duty-rule-authority.port';

/**
 * Feature 82 FR-015: the approver is a person the school named for
 * `access.duty_conflicts`. Read grants under the same locks as revocation.
 */
@Injectable()
export class NamedApproverDutyRuleAuthority implements DutyRuleAuthority {
  constructor(
    private readonly approvers: NamedApproverService,
    private readonly prisma: PrismaService,
    @Inject(REQUEST) private readonly request: Request,
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime?: PurposeElevationRuntime,
  ) {}

  async isPlatformOperator(person: string, tx?: Prisma.TransactionClient) {
    if (!this.request?.user?.sub || this.request.user.tenant_id) return false;
    if (tx) await lockPlatformGrants(tx);
    return holdsLivePlatformOperator(tx ?? this.prisma, person);
  }

  async hasFreshStepUp(actor: DutyRuleActor, tx?: Prisma.TransactionClient) {
    if (!tx) return false;
    const tenantId = this.request.user?.tenant_id ?? null;
    if (tenantId && deriveCredentialChannel(this.request) === 'BEARER') {
      if (!actor.sessionId) return false;
      if (
        !(await loadSessionElevation(tx, actor.principalId, actor.sessionId))
      ) {
        return false;
      }
      return Boolean(
        await findRecentSessionReauthProof(tx, {
          tenantId,
          userId: actor.principalId,
          sessionId: actor.sessionId,
        }),
      );
    }
    const purpose = elevationPurposeFor(
      tenantId ? 'SchoolDutyRulesController' : 'PlatformDutyRulesController',
      'draft',
    );
    if (!this.runtime || !purpose) return false;
    const ctx = await resolveCeremonyContext(
      this.runtime.context,
      this.request,
    );
    if (ctx.userId !== actor.principalId || ctx.tenantId !== tenantId)
      return false;
    const bindings = new MfaBindingStore(this.prisma);
    const elevations = new SessionElevationStore(this.prisma);
    return new PurposeElevationVerifier({
      platformOperator: (id) => holdsLivePlatformOperator(tx, id),
      bindings: { active: (id) => bindings.active(id, tx) },
      elevations: { decide: (proof, now) => elevations.decide(proof, now, tx) },
    }).isElevated(ctx, purpose);
  }

  async mayDraftSchoolRules(
    school: string,
    person: string,
    tx?: Prisma.TransactionClient,
  ) {
    const user = this.request?.user;
    if (!user?.tenant_id || user.sub !== person) return false;
    if (tx) await lockSchoolGrants(tx, user.tenant_id, school);
    return holdsCapability(
      user.tenant_id,
      school,
      'access.duty_conflicts.draft',
      person,
      new Date(),
      tx ?? this.prisma,
      secondFactorProven(this.request),
    );
  }

  isNamedApprover(
    organizationId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (family !== DUTY_RULE_APPROVER_FAMILY) return Promise.resolve(false);
    return this.approvers.isNamedApprover(organizationId, family, personId, tx);
  }
}
