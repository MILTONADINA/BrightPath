import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { SchoolRecordActor } from './school-record.types';

/** The verified principal; nothing from the request body names the actor. */
export function requireActor(req: Request): SchoolRecordActor {
  const tenantId = req.user?.tenant_id;
  const userId = req.user?.sub;
  if (!tenantId || !userId) throw new ForbiddenException('Tenant not found');
  return { tenantId, userId };
}
