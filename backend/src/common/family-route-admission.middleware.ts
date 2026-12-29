import { Inject, Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  ACTIVE_RELEASE_PROFILE,
  ActiveReleaseProfile,
} from './active-release-profile';
import {
  assertFamilyRouteAdmitted,
  resolveRouteFamily,
} from './family-route-admission.helper';
import { isReleaseRestrictedRuntime } from './guards/release-admission.guard';

/**
 * Feature 61 FR-003 / US-61.1: family admission in front of every route of a
 * family-owned module (university, university exams, tvet, and the misc
 * tvet-equipment controller), for every HTTP method, before authentication
 * and before any domain read. Applied with forRoutes(<controllers>) so a route
 * added to one of those controllers is covered without a decorator. The
 * denial log carries only the denial class and the family id: no tenant,
 * user or resource identifier and no payload (Denial logging).
 */
@Injectable()
export class FamilyRouteAdmissionMiddleware implements NestMiddleware {
  private readonly logger = new Logger('FamilyRouteAdmission');

  constructor(
    @Inject(ACTIVE_RELEASE_PROFILE)
    private readonly profile: ActiveReleaseProfile,
  ) {}

  use(req: Request, _res: Response, next: NextFunction): void {
    const familyId = resolveRouteFamily(req.originalUrl ?? req.url);
    try {
      assertFamilyRouteAdmitted(
        familyId,
        this.profile,
        undefined,
        isReleaseRestrictedRuntime(process.env),
      );
    } catch (error) {
      this.logger.warn(
        JSON.stringify({
          event: 'coverage_family_admission_denied_total',
          denialClass: 'RELEASE.OPERATION.DISABLED',
          familyId: familyId ?? 'UNRECOGNISED',
        }),
      );
      throw error;
    }
    next();
  }
}
