import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  HttpException,
  Injectable,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { AuthenticatedRequest } from '../../../auth/authenticated-request.interface';
import { PrismaService } from '../../../prisma/prisma.service';
import { LMS_APPROVER_FAMILIES } from '../../lms-approver-families';
import { LmsLifecycleScope } from '../../lms-lifecycle-scope.service';
import {
  DRAFTABLE_FAMILIES,
  requireSecondFactor,
} from './lms-governance-bindings';

/** Marks a refusal raised before any write, so the request key is released. */
export async function provenRefusal<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HttpException && error.getStatus() < 500)
      Object.assign(error, { provenNoEffect: true });
    throw error;
  }
}

/**
 * Runs before the idempotency reservation, so a stored answer passes the same
 * live nomination and second factor. The write repeats both under the lock.
 */
@Injectable()
export class LmsGovernanceApproverGuard implements CanActivate {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { params, body } = context.switchToHttp().getRequest<{
      params: { family: string };
      body?: { schoolId?: unknown };
    }>();
    const family = DRAFTABLE_FAMILIES.find((id) => id === params.family);
    const school = body?.schoolId;
    if (!family || typeof school !== 'string' || !isUUID(school))
      throw new BadRequestException();
    return provenRefusal(async () => {
      const actor = await this.scope.governanceReader(
        request,
        school,
        LMS_APPROVER_FAMILIES[family],
      );
      await requireSecondFactor(
        this.prisma,
        actor.personId,
        request.user?.sessionId,
      );
      return true;
    });
  }
}
