import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import {
  guardedLearners,
  ownLearners,
  type HeldLearner,
} from './relationship-held.resolver';

const OWN_RECORD = 'ownRecordRelationship';

/** `self` is the caller's own learner record; `child` a guarded learner. */
export type OwnRecordKind = 'self' | 'child';

export const OwnRecord = (kind: OwnRecordKind) => SetMetadata(OWN_RECORD, kind);

export type OwnRecordRequest = AuthenticatedRequest & {
  params: Record<string, string | undefined>;
  /** Set by the guard: the learners this request may read. */
  heldLearners?: { tenantId: string; learners: HeldLearner[] };
};

/**
 * Feature 30 FR-100 (INV-AUTHZ-616, PROVISIONAL): admits by the live
 * relationship alone. No role row is read, a support session is refused, and a
 * handler that declares no relationship is refused.
 */
@Injectable()
export class OwnRecordGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const kind = this.reflector.get<OwnRecordKind | undefined>(
      OWN_RECORD,
      context.getHandler(),
    );
    const req = context.switchToHttp().getRequest<OwnRecordRequest>();
    const actorId = requestGrantPrincipalId(req);
    const tenantId = requestTenantId(req);
    const child = req.params?.studentId;
    if (!kind || (child !== undefined && !isUUID(child))) throw this.denied();
    const snapshot = await requestAuthorizationSnapshot(this.prisma, req);
    const holder = {
      tenantId,
      actorId,
      schoolId: snapshot?.leafSchoolId ?? null,
    };
    const learners =
      kind === 'self'
        ? await ownLearners(this.prisma, holder)
        : await guardedLearners(this.prisma, holder, child);
    if (learners.length === 0) throw this.denied();
    req.heldLearners = { tenantId, learners };
    return true;
  }

  private denied(): ForbiddenException {
    return new ForbiddenException('You cannot open this record.');
  }
}
