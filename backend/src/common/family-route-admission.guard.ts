import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ACTIVE_RELEASE_PROFILE,
  type ActiveReleaseProfile,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
} from './active-release-profile';
import { FamilyRouteAdmissionMiddleware } from './family-route-admission.middleware';

/**
 * Feature 61 FR-003, ledger BM-238: the family route check of the middleware,
 * as a controller guard. A controller whose routes are typed catalogue bindings
 * lists it first, so the global release containment answers before it and the
 * check still runs before authentication and any domain read. Same decision,
 * same refusal, same log. With no profile provided it holds the unsigned, empty
 * one, which admits nothing.
 */
@Injectable()
export class FamilyRouteAdmissionGuard implements CanActivate {
  private readonly admission: FamilyRouteAdmissionMiddleware;

  constructor(
    @Optional()
    @Inject(ACTIVE_RELEASE_PROFILE)
    profile?: ActiveReleaseProfile,
  ) {
    this.admission = new FamilyRouteAdmissionMiddleware(
      profile ?? UNSIGNED_EMPTY_RELEASE_PROFILE,
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    this.admission.use(
      http.getRequest<Request>(),
      http.getResponse<Response>(),
      () => undefined,
    );
    return true;
  }
}
