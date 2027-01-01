import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { requestGrantPrincipalId } from '../common/request-identity';
import { TenancyLifecycleAuthority } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';

/**
 * Creating an institution creates a school leaf: the recorded tenant owner's
 * `school.create` with its step-up. Decided in a guard, so a step-up refusal
 * comes before the idempotency record and the same key is retried.
 */
@Injectable()
export class InstitutionCreateGuard implements CanActivate {
  constructor(private readonly authority: TenancyLifecycleAuthority) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    await this.authority.assert(
      requestGrantPrincipalId(request as never),
      'school.create',
      request,
    );
    return true;
  }
}
