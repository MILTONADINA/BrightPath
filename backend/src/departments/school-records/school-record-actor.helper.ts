import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { isImpersonatedRequest } from '../../common/request-identity';
import { refuse, type SchoolRecordActor } from './school-record.types';

/** All these routes read of a request: the verified principal. */
export type ActorRequest = Pick<Request, 'user'>;

/**
 * Who drafts. A support impersonation session is refused: the publisher check
 * refuses it too, so nobody drafts as a person and publishes as themselves.
 */
export function requireDrafter(req: ActorRequest): SchoolRecordActor {
  if (isImpersonatedRequest(req)) throw refuse('DRAFT_NOT_ALLOWED');
  return requireActor(req);
}

/** Who reads a version list: the person, never a support session for them. */
export function requireReader(req: ActorRequest): SchoolRecordActor {
  if (isImpersonatedRequest(req)) throw refuse('READ_NOT_ALLOWED');
  return requireActor(req);
}

/** The verified principal; nothing from the request body names the actor. */
export function requireActor(req: ActorRequest): SchoolRecordActor {
  const tenantId = req.user?.tenant_id;
  const userId = req.user?.sub;
  if (!tenantId || !userId) throw new ForbiddenException('Tenant not found');
  return { tenantId, userId };
}
