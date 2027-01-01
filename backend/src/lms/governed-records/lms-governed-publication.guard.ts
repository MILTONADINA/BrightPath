import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import {
  GOVERNED,
  LMS_GOVERNED_FAMILIES,
} from './lms-governed-records.contract';

/** Runs before the idempotency reservation, including on every cache hit.
 * The service repeats this decision under the school lock before writing.
 */
@Injectable()
export class LmsGovernedPublicationGuard implements CanActivate {
  constructor(private readonly scope: LmsLifecycleScope) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { params, body } = context.switchToHttp().getRequest<{
      params: { family: string };
      body?: { schoolId?: unknown };
    }>();
    const family = LMS_GOVERNED_FAMILIES.find((id) => id === params.family);
    const school = body?.schoolId;
    if (!family || typeof school !== 'string' || !isUUID(school))
      throw new BadRequestException();
    await this.scope.governanceReader(
      request,
      school,
      GOVERNED[family].approver,
    );
    return true;
  }
}

@Injectable()
export class LmsGovernedDraftGuard implements CanActivate {
  constructor(private readonly scope: LmsLifecycleScope) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const school = http.getRequest<{ body?: { schoolId?: unknown } }>().body
      ?.schoolId;
    if (typeof school !== 'string' || !isUUID(school))
      throw new BadRequestException();
    await this.scope.teachingActor(
      http.getRequest<AuthenticatedRequest>(),
      school,
    );
    return true;
  }
}
