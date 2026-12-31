import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';

export function linkedLearner(
  tenant: string,
  school: string,
  actor: string,
  id?: string,
) {
  return {
    tenant_id: tenant,
    organization_id: school,
    profile_id: actor,
    current_status: 'active',
    deleted_at: null,
    ...(id ? { id } : {}),
  };
}

/** Check the link before replay. The transaction independently rechecks it. */
@Injectable()
export class OptionLearnerGuard {
  constructor(private readonly db: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<SchoolCapabilityRequest>();
    const actor = requestGrantPrincipalId(req);
    const tenant = requestTenantId(req);
    const read = context.getHandler().name === 'mine';
    const input = (read ? req.query : req.body) as
      Record<string, unknown> | undefined;
    // The first picker itself lists only schools of linked active records.
    if (read && input?.kind === 'schools') return true;
    const school = input?.organizationId;
    const id = input?.studentId;
    if (
      typeof school !== 'string' ||
      !isUUID(school) ||
      ((!read || id !== undefined) && (typeof id !== 'string' || !isUUID(id)))
    )
      throw new ForbiddenException('LEARNER_SCOPE');
    const student = await this.db.students.findFirst({
      where: linkedLearner(
        tenant,
        school,
        actor,
        typeof id === 'string' ? id : undefined,
      ),
      select: { id: true },
    });
    if (!student) throw new ForbiddenException('LEARNER_SCOPE');
    return true;
  }
}
