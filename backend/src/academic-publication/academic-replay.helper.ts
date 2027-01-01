import { ForbiddenException } from '@nestjs/common';
import type { AcademicPublicationOperation } from '../common/capabilities/academic-publication.capabilities';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { storedAnswer } from '../common/interceptors/stored-answer.helper';
import {
  admitAcademicOperation,
  type AcademicPublicationRequest,
} from './academic-publication-actor.helper';
import {
  admitAcademicPolicy,
  policyScope,
} from './academic-publication-policy-actor.helper';
import { checkAcademicWrite } from './academic-write-authority.helper';

/** HTTP cache hits bypass the service. Resolve the current profile school,
 * then verify the receipt belongs to it under the same lock as a new effect.
 */
export const AcademicReplay = (
  operation: AcademicPublicationOperation | 'policy',
) =>
  ReplayedThrough(async (prisma, tenantId, cached, context) => {
    if (!context) throw new ForbiddenException();
    const req = context.switchToHttp().getRequest<AcademicPublicationRequest>();
    const actor =
      operation === 'policy'
        ? await admitAcademicPolicy(prisma, req)
        : await admitAcademicOperation(prisma, req, operation);
    if (actor.tenantId !== tenantId) throw new ForbiddenException();
    return prisma.$transaction(
      async (tx) => {
        await checkAcademicWrite(tx, actor);
        if (operation === 'policy') {
          const stored = storedAnswer(cached);
          if (
            !stored ||
            typeof stored !== 'object' ||
            !('id' in stored) ||
            typeof stored.id !== 'string' ||
            !(await tx.academic_publication_policies.findFirst({
              where: { ...policyScope(actor), id: stored.id },
              select: { id: true },
            }))
          )
            throw new ForbiddenException();
        } else {
          const body: unknown = req.body;
          if (
            !body ||
            typeof body !== 'object' ||
            !('intent_id' in body) ||
            typeof body.intent_id !== 'string' ||
            !(await tx.academic_publication_intents.findFirst({
              where: {
                ...policyScope(actor),
                actor_id: actor.actorId,
                operation_id: operation,
                intent_id: body.intent_id,
              },
              select: { result_ref: true },
            }))
          )
            throw new ForbiddenException();
        }
        return cached;
      },
      { isolationLevel: 'ReadCommitted' },
    );
  });
