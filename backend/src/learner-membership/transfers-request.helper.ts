import { Request } from 'express';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/** Caller tenant and actor of a `TransfersController` request (moved verbatim). */
export const tenant = (req: Request) => requireTenantId(req.user?.tenant_id);
export const actor = (req: Request) => requireActorId(req.user?.sub);
