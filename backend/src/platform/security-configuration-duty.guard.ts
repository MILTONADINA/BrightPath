import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
  type FactoryProvider,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import {
  SECURITY_CONFIGURATION_DUTIES,
  type SecurityConfigurationDuty,
  type SecurityConfigurationFamily,
} from '../common/capabilities/platform-security-configuration.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requestGrantPrincipalId } from '../common/request-identity';
import {
  PLATFORM_OPERATORS,
  versionRefusal,
  type PlatformOperatorPort,
} from '../common/security-content/governed-record.helper';
import { SessionElevationTenancyLifecycleStepUp } from '../tenancy-lifecycle/session-elevation-step-up.adapter';

type Act = 'draft' | 'approve' | 'read';

interface ActRule {
  family: SecurityConfigurationFamily;
  act: Act;
}

const ACT_RULE = 'securityConfigurationAct';

/**
 * INV-AUTHZ-596: the route's act. A support session, a tenant principal and
 * anyone the roster does not name for the act's duty are refused. A write also
 * needs the second factor and a fresh platform step-up. A guard, so a refusal
 * comes before the handler and before an idempotency key is reserved.
 */
@Injectable()
export class SecurityConfigurationDutyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sources: AuthoritySourceResolver,
    private readonly stepUp: SessionElevationTenancyLifecycleStepUp,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.get<ActRule | undefined>(
      ACT_RULE,
      context.getHandler(),
    );
    const req = context.switchToHttp().getRequest<Request>();
    const personId = requestGrantPrincipalId(req);
    const { family, act } = rule ?? {};
    const tenantless = !(req.user as { tenant_id?: string | null }).tenant_id;
    if (!family || !act || !tenantless) throw refused(family);

    const duties = SECURITY_CONFIGURATION_DUTIES[family];
    const asked: SecurityConfigurationDuty[] =
      act === 'read' ? [duties.approve, duties.draft] : [duties[act]];
    // FR-056: only a write records the roster order.
    const records = act !== 'read';
    let held: SecurityConfigurationDuty | undefined;
    for (const duty of asked) {
      if (await this.sources.holdsForCaller(personId, duty, { records })) {
        held = duty;
        break;
      }
    }
    if (!held) throw refused(family);
    if (act === 'read') return true;

    if (!(await this.stepUp.hasFreshElevation(personId, held, req))) {
      throw Object.assign(
        new DomainException(
          ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
          'A fresh step-up for this operation is required',
          { capability: held },
        ),
        { provenNoEffect: true },
      );
    }
    return true;
  }
}

function refused(family: SecurityConfigurationFamily | undefined) {
  return versionRefusal(
    'OPERATOR_REQUIRED',
    'A named platform operator is required for this step',
    { family: family ?? null },
  );
}

/** Binds one handler to its family and act. */
export function SecurityConfigurationAct(
  family: SecurityConfigurationFamily,
  act: Act,
): MethodDecorator {
  const bound = [
    SetMetadata(ACT_RULE, { family, act }),
    UseGuards(SecurityConfigurationDutyGuard),
  ];
  return applyDecorators(
    ...(act === 'read' ? bound : [...bound, RequireMfaProof()]),
  );
}

/**
 * The drafting and approval port of feature 33: the exact duty, never any
 * rostered operator. It records nothing; the route guard already did.
 */
export const SECURITY_CONFIGURATION_OPERATORS: FactoryProvider<PlatformOperatorPort> =
  {
    provide: PLATFORM_OPERATORS,
    inject: [AuthoritySourceResolver],
    useFactory: (sources: AuthoritySourceResolver) => ({
      mayDraft: (family, personId) =>
        sources.holdsForCaller(
          personId,
          SECURITY_CONFIGURATION_DUTIES[family].draft,
        ),
      mayApprove: (family, personId) =>
        sources.holdsForCaller(
          personId,
          SECURITY_CONFIGURATION_DUTIES[family].approve,
        ),
    }),
  };

export const SECURITY_CONFIGURATION_GUARD_PROVIDERS = [
  SECURITY_CONFIGURATION_OPERATORS,
  SecurityConfigurationDutyGuard,
  SessionElevationTenancyLifecycleStepUp,
];
