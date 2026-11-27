import { Inject, Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  ACTIVE_RELEASE_PROFILE,
  ActiveReleaseProfile,
  admittedLevelsOf,
} from '../common/active-release-profile';
import {
  assertInstitutionLevelAdmitted,
  resolveInstitutionLevel,
} from './institution-level-admission.helper';

/**
 * Feature 61 FR-003: profile admission in front of every InstitutionModule
 * route, for every HTTP method, before authentication and before any domain
 * read. Applied by path in InstitutionModule.configure, so a route added to a
 * level controller without a decorator is still covered. The denial log holds
 * the denial class and level only (Data Ownership, Denial logging).
 */
@Injectable()
export class InstitutionLevelAdmissionMiddleware implements NestMiddleware {
  private readonly logger = new Logger('InstitutionLevelAdmission');

  constructor(
    @Inject(ACTIVE_RELEASE_PROFILE)
    private readonly profile: ActiveReleaseProfile,
  ) {}

  use(req: Request, _res: Response, next: NextFunction): void {
    const level = resolveInstitutionLevel(req.originalUrl ?? req.url);
    try {
      assertInstitutionLevelAdmitted(level, admittedLevelsOf(this.profile));
    } catch (error) {
      this.logger.warn(
        JSON.stringify({
          event: 'coverage_profile_admission_denied_total',
          denialClass: 'RELEASE.OPERATION.DISABLED',
          level: level ?? 'UNRECOGNISED',
        }),
      );
      throw error;
    }
    next();
  }
}
