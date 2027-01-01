import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { isUUID } from 'class-validator';
import { requestGrantPrincipalId } from '../common/request-identity';
import { PlanEntitlementService } from './plan-entitlement.service';

/** In front of the idempotency replay: authority and price as they are now. */
@Injectable()
export class PlanEntitlementWriteGuard implements CanActivate {
  constructor(private readonly plans: PlanEntitlementService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const { id } = request.params as { id?: string };
    const { feature_key } = (request.body ?? {}) as { feature_key?: unknown };
    await this.plans.requireWritable(requestGrantPrincipalId(request), {
      draftId: isUUID(id) ? id : undefined,
      featureKey: typeof feature_key === 'string' ? feature_key : undefined,
    });
    return true;
  }
}
