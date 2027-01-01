import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { releaseOnStepUp } from '../../common/errors/step-up-refusal.exception';
import { PrismaService } from '../../prisma/prisma.service';
import {
  commLifecycleActor,
  requireCommSchool,
} from '../audiences/comm-lifecycle.helper';
import { COMM_CAPABILITY_NOT_GRANTED } from '../outbox/comm-capability-grants';

export const COMM_EXPORT_CAPABILITY = 'communication.message.export';

export interface CommExportActor {
  tenantId: string;
  actorId: string;
  sessionId: string | null;
}

export function commExportActor(req: AuthenticatedRequest): CommExportActor {
  return {
    ...commLifecycleActor(req),
    sessionId: req.user.sessionId ?? null,
  };
}

/** The school the session acts in, or null when it names none. */
function actingSchool(req: AuthenticatedRequest): string | null {
  try {
    return requireRequestSnapshot(req).leafSchoolId;
  } catch {
    return null;
  }
}

/** A stored answer passes the same live read before it is repeated. */
export const commExportReplayView: ReplayView = async (
  prisma,
  _tenantId,
  cached,
  request,
) => {
  const req = request as unknown as AuthenticatedRequest;
  await requireLiveExportGrant(
    prisma,
    commExportActor(req),
    (req.body as { organization_id: string }).organization_id,
  );
  return cached;
};

/** The stored export grant at this school; no role name opens anything. */
@Injectable()
export class CommMessageExportGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const named =
      (req.query as Record<string, unknown> | undefined)?.organization_id ??
      (req.body as Record<string, unknown> | undefined)?.organization_id;
    const acting = actingSchool(req);
    if (typeof named !== 'string' || !isUUID(named))
      throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
    if (acting && acting !== named)
      throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
    const { tenantId, actorId } = commLifecycleActor(req);
    await requireCommSchool(this.prisma, tenantId, named);
    const held = await holdsCapability(
      tenantId,
      named,
      COMM_EXPORT_CAPABILITY,
      actorId,
      new Date(),
      this.prisma,
    );
    if (!held) throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
    return true;
  }
}

/** Read again in the writing transaction: the live grant and this session's factor. */
export async function requireLiveExportGrant(
  tx: Prisma.TransactionClient,
  actor: CommExportActor,
  organizationId: string,
): Promise<void> {
  const proof = await loadSessionAssurance(tx, actor.actorId, actor.sessionId);
  const held = await holdsCapability(
    actor.tenantId,
    organizationId,
    COMM_EXPORT_CAPABILITY,
    actor.actorId,
    new Date(),
    tx,
    proof.elevation !== null,
  ).catch(releaseOnStepUp);
  if (!held) throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
}
