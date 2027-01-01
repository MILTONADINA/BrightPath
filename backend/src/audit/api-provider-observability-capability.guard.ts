import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';
import { isImpersonatedRequest } from '../common/request-identity';
import { operatorRefusal } from '../auth/role-grants/authority-source.operator.helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterMarkStore,
  type OperatorRosterSource,
} from '../auth/role-grants/authority-source.ports';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ApiProviderObservabilityCapability } from '../common/capabilities/api-provider-observability.capabilities';
import type { WorkflowContractCapability } from '../common/capabilities/workflow-contract.capabilities';
import { sessionProven } from '../settings/country-profiles-publish.guard';
import { ProductionSignalService } from './production-signal.service';

export const API_PROVIDER_OBSERVABILITY_CAPABILITY_KEY =
  'apiProviderObservabilityCapability';

export type OperatorDutyCapability =
  ApiProviderObservabilityCapability | WorkflowContractCapability;

/** The duties a route takes; the holder of any one of them is admitted. */
export const RequireApiProviderObservabilityCapability = (
  ...capabilities: OperatorDutyCapability[]
) => SetMetadata(API_PROVIDER_OBSERVABILITY_CAPABILITY_KEY, capabilities);

/**
 * Feature 55 control-plane guard (runs after SupabaseGuard). Observability is a
 * platform duty: the signed operator roster names the person for exactly the
 * declared capability AND they hold a live platform_operator grant (feature 30
 * FR-091, FR-094). PROVISIONAL, the owner confirms before main. No tenant role
 * admits; impersonation and an undeclared route are refused. The denial is
 * counted without identifiers.
 */
@Injectable()
export class ApiProviderObservabilityCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly signals: ProductionSignalService,
    @Inject(OPERATOR_ROSTER_SOURCE)
    private readonly roster: OperatorRosterSource,
    @Inject(OPERATOR_ROSTER_MARK)
    private readonly marks: OperatorRosterMarkStore,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capabilities =
      this.reflector.getAllAndOverride<OperatorDutyCapability[] | undefined>(
        API_PROVIDER_OBSERVABILITY_CAPABILITY_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    const req = context
      .switchToHttp()
      .getRequest<RoleScopedRequest & Request>();
    const personId = req.user?.sub;
    if (personId && !isImpersonatedRequest(req)) {
      for (const capability of capabilities) {
        const refusal = await operatorRefusal(
          { roster: this.roster, marks: this.marks },
          {
            personId,
            capability,
            now: new Date(),
            tx: this.prisma,
            records: false,
          },
        );
        if (refusal !== null) continue;
        // The workflow duties also take this session's second factor.
        if (capability.startsWith('workflow.') && !sessionProven(req)) {
          throw beforeAnyWrite(
            new DomainException(
              ErrorCode.SECURITY_STEP_UP_REQUIRED,
              'A second factor is required for this action',
            ),
          );
        }
        return true;
      }
    }
    this.signals.record('auth_denial_total', { surface: 'control_plane' });
    throw beforeAnyWrite(
      new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'This operation is not permitted',
      ),
    );
  }
}
