import { applyDecorators, type Type } from '@nestjs/common';
import { ApiCreatedResponse, ApiHeader } from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireActorId } from '../common/require-actor-id';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Required on every register mutation',
};

/**
 * Every incident-register mutation: the required Idempotency-Key header and
 * its 201 response schema (feature 81; feature 53 FR-001).
 */
export const ApiIncidentMutationCreated = (type: Type<unknown>) =>
  applyDecorators(ApiHeader(IDEMPOTENCY_HEADER), ApiCreatedResponse({ type }));

/** The acting principal of an incident-register route (verified session subject). */
export const incidentActor = (req: RoleScopedRequest): string =>
  requireActorId(req.user?.sub);
