import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UniversityExamCapability } from '../common/capabilities/university-exam.capabilities';
import type { RoleScopedRequest } from '../auth/roles.guard';

export const EXAM_CAPABILITY_KEY = 'university_exam_capability';

/**
 * The grant source for tertiary exam capabilities (OWNER-GRANT-001). The only
 * binding shipped is DenyAllExamCapabilityGrants: no grant source exists yet,
 * so a capability-gated operation refuses.
 */
export abstract class ExamCapabilityGrants {
  abstract has(
    tenantId: string,
    userId: string,
    capability: UniversityExamCapability,
  ): Promise<boolean>;
}

@Injectable()
export class DenyAllExamCapabilityGrants extends ExamCapabilityGrants {
  has(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

@Injectable()
export class ExamCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(ExamCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly grants: ExamCapabilityGrants,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.get<UniversityExamCapability | undefined>(
      EXAM_CAPABILITY_KEY,
      context.getHandler(),
    );
    if (!capability) return true;
    const user = context.switchToHttp().getRequest<RoleScopedRequest>().user;
    const granted =
      !!user?.tenant_id &&
      !!user.sub &&
      (await this.grants.has(user.tenant_id, user.sub, capability));
    if (granted) return true;
    this.logger.warn(`Access denied: capability ${capability} not granted`);
    throw new ForbiddenException('Required capability is not granted');
  }
}

/** Gate a route on a capability; it refuses unless a grant source grants it. */
export const RequiresExamCapability = (capability: UniversityExamCapability) =>
  applyDecorators(
    SetMetadata(EXAM_CAPABILITY_KEY, capability),
    UseGuards(ExamCapabilityGuard),
  );
