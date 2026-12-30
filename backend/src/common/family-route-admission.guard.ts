import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { FamilyRouteAdmissionMiddleware } from './family-route-admission.middleware';

/**
 * Feature 61 FR-003, ledger BM-238: the family route check of the middleware,
 * as a controller guard. A controller whose routes are typed catalogue bindings
 * lists it first, so the global release containment answers before it and the
 * check still runs before authentication and any domain read. Same decision,
 * same refusal, same log.
 */
@Injectable()
export class FamilyRouteAdmissionGuard implements CanActivate {
  constructor(private readonly admission: FamilyRouteAdmissionMiddleware) {}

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
