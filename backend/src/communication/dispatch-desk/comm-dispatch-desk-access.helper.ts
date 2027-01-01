import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { schoolsWhereCapabilityHeld } from '../../auth/role-grants/school-capability-holding.helper';
import { releaseOnStepUp } from '../../common/errors/step-up-refusal.exception';
import { PrismaService } from '../../prisma/prisma.service';
import {
  commLifecycleActor,
  requireCommSchool,
  type CommLifecycleActor,
} from '../audiences/comm-lifecycle.helper';
import {
  COMM_CAPABILITY_GRANTS,
  COMM_CAPABILITY_NOT_GRANTED,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';

/** The school the session acts in, or null when it names none. */
function actingSchool(req: AuthenticatedRequest): string | null {
  try {
    return requireRequestSnapshot(req).leafSchoolId;
  } catch {
    return null;
  }
}

/**
 * features/feature-09 FR-023/FR-024: the reader holds communication.dispatch at
 * the school asked for, and the acting school narrows the read. A session with
 * no acting school reads only where the person holds the grant at one school.
 */
export async function requireDeskReader(
  prisma: PrismaService,
  grants: CommCapabilityGrantSource,
  req: AuthenticatedRequest,
  organizationId: string,
): Promise<CommLifecycleActor> {
  const actor = commLifecycleActor(req);
  const refuse = () => new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
  const acting = actingSchool(req);
  if (acting && acting !== organizationId) throw refuse();
  await requireCommSchool(prisma, actor.tenantId, organizationId);
  await requireCommCapability(grants, {
    ...actor,
    organizationId,
    capability: 'communication.dispatch',
  });
  if (!acting) {
    const held = await schoolsWhereCapabilityHeld(
      actor.tenantId,
      'communication.dispatch',
      actor.actorId,
      new Date(),
      prisma,
    ).catch(releaseOnStepUp);
    if (held.length !== 1) throw refuse();
  }
  return actor;
}

/** Decides every read of the send screen, on the school its query names. */
@Injectable()
export class CommDispatchDeskGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const school = (req.query as Record<string, unknown>).organization_id;
    if (typeof school !== 'string' || !isUUID(school))
      throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
    await requireDeskReader(this.prisma, this.grants, req, school);
    return true;
  }
}

/** One answer for unknown, unpublished, replaced and other-school audiences. */
export function audienceNotAvailable(): NotFoundException {
  return new NotFoundException('COMM_DISPATCH_AUDIENCE_NOT_AVAILABLE');
}
