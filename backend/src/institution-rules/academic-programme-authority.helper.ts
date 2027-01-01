import {
  BadRequestException,
  ForbiddenException,
  HttpException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { requireSchoolCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { releaseOnStepUp } from '../common/errors/step-up-refusal.exception';
import {
  isImpersonatedRequest,
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import {
  requireIdempotencyKey,
  type InstitutionRulesRequest,
} from './institution-rules-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';

export type ProgrammeCapability =
  'academic.programme.draft' | 'academic.programme.publish';

type Db = Prisma.TransactionClient | PrismaService;

/** STRUCT-PROG-006: the person behind a support session lends nothing. */
export function programmeActorOf(request: RoleScopedRequest) {
  if (isImpersonatedRequest(request))
    throw new ForbiddenException({
      code: 'ACADEMIC_PROGRAMME_SUPPORT_SESSION_REFUSED',
      message: 'Programmes cannot be changed from a support session',
    });
  return {
    userId: requestGrantPrincipalId(request),
    tenantId: requestTenantId(request),
  };
}

export async function assertActingProgrammeSchool(
  prisma: PrismaService,
  request: RoleScopedRequest,
  organizationId: string,
) {
  const acting = await requestAuthorizationSnapshot(prisma, request);
  if (acting?.leafSchoolId !== organizationId)
    throw new ForbiddenException({
      code: 'ACADEMIC_PROGRAMME_NOT_ACTING_SCHOOL',
      message: 'Switch to that school to work with its programmes',
    });
}

/** The stored grant and this session's second factor as they stand now. */
export function liveProgrammeAuthority(
  request: RoleScopedRequest,
  organizationId: string,
  capability: ProgrammeCapability,
) {
  return async (db: Db) => {
    const proof = await loadSessionAssurance(
      db,
      requestGrantPrincipalId(request),
      request.user?.sessionId ?? null,
    );
    await requireSchoolCapability(
      request,
      organizationId,
      capability,
      db,
      proof.elevation !== null,
    ).catch(releaseOnStepUp);
  };
}

export type LiveProgrammeAuthority = ReturnType<typeof liveProgrammeAuthority>;

/** Refusals of a write are thrown before its transaction commits. */
export function programmeRefusedWithoutEffect(error: unknown): never {
  if (error instanceof HttpException)
    Object.assign(error, { provenNoEffect: true });
  throw error;
}

/** A stored answer passes the same live read as the act. */
export function programmeReplayView(
  capability: ProgrammeCapability,
): ReplayView {
  return async (prisma, _tenantId, cached, request) => {
    const req = request as unknown as RoleScopedRequest;
    const { organization_id } = request.body as { organization_id: string };
    await assertActingProgrammeSchool(prisma, req, organization_id);
    await liveProgrammeAuthority(req, organization_id, capability)(prisma);
    return cached;
  };
}

/**
 * One write: the actor, the acting school and the live read; any refusal is
 * marked as without effect.
 */
export async function runProgrammeWrite<T>(
  prisma: PrismaService,
  request: RoleScopedRequest,
  organizationId: string,
  capability: ProgrammeCapability,
  write: (
    actor: ReturnType<typeof programmeActorOf>,
    live: LiveProgrammeAuthority,
  ) => Promise<T>,
): Promise<T> {
  try {
    const actor = programmeActorOf(request);
    await assertActingProgrammeSchool(prisma, request, organizationId);
    return await write(
      actor,
      liveProgrammeAuthority(request, organizationId, capability),
    );
  } catch (error) {
    programmeRefusedWithoutEffect(error);
  }
}

export function idempotencyKey(req: InstitutionRulesRequest): string {
  const key = requireIdempotencyKey(req);
  if (key.length > 128) {
    throw new BadRequestException('Idempotency-Key is at most 128 characters');
  }
  return key;
}
