import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { SchoolRecordActor } from './school-record.types';

/** All these routes read of a request: the verified principal. */
export type ActorRequest = Pick<Request, 'user'>;

/** The verified principal; nothing from the request body names the actor. */
export function requireActor(req: ActorRequest): SchoolRecordActor {
  const tenantId = req.user?.tenant_id;
  const userId = req.user?.sub;
  if (!tenantId || !userId) throw new ForbiddenException('Tenant not found');
  return { tenantId, userId };
}
