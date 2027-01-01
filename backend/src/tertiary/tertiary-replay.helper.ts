import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { storedAnswer } from '../common/interceptors/stored-answer.helper';
import { requireTertiaryDuty } from './tertiary-authority.helper';
import {
  resolveTertiaryCtx,
  tertiaryActor,
  scopeWhere,
} from './tertiary-scope.helper';
import { loadCase } from './tertiary-case.helper';
import { requireOtherApplicant } from './applicant-identity.helper';
import { eligibleEnrolment } from './identifier-eligibility.helper';

/** Cache hits bypass the handler, not the school lock or subject checks. */
export function replayDuty(capability: string) {
  return ReplayedThrough(async (db, tenant, cached, context) => {
    const request = context
      ?.switchToHttp()
      .getRequest<RoleScopedRequest & { body: Record<string, string> }>();
    if (!request) throw new ForbiddenException();
    const actor = tertiaryActor(request);
    if (!tenant || actor.tenantId !== tenant) throw new ForbiddenException();
    const ctx = await resolveTertiaryCtx(
      db,
      actor,
      request.body.organization_id,
    );
    const answer = storedAnswer(cached);
    return db.$transaction(async (tx) => {
      await requireTertiaryDuty(tx, ctx, capability);
      const scope = scopeWhere(ctx);
      if (capability.startsWith('tertiary.progression.')) {
        const learner = await tx.students.findFirst({
          where: { ...scope, id: request.body.learner_ref, deleted_at: null },
          select: { profile_id: true },
        });
        if (
          !learner?.profile_id ||
          learner.profile_id === ctx.actorId ||
          (request.body.learner_user_id &&
            request.body.learner_user_id !== learner.profile_id)
        )
          throw new ForbiddenException();
      }
      if (capability === 'tertiary.enrolment.create') {
        if (!answer || typeof answer !== 'object')
          throw new ForbiddenException();
        const id =
          'enrolment_id' in answer
            ? answer.enrolment_id
            : 'id' in answer
              ? answer.id
              : null;
        if (typeof id !== 'string') throw new ForbiddenException();
        await eligibleEnrolment(tx, ctx, id);
      }
      if (
        capability === 'tertiary.application.review' ||
        capability === 'tertiary.offer.respond'
      ) {
        if (
          !answer ||
          typeof answer !== 'object' ||
          !('case_id' in answer) ||
          typeof answer.case_id !== 'string'
        )
          throw new ForbiddenException();
        await requireOtherApplicant(
          tx,
          ctx,
          await loadCase(tx, ctx, answer.case_id),
        );
      }
      if (
        capability === 'tertiary.academic_period.publish' &&
        !(await tx.tertiary_academic_period_versions.findFirst({
          where: {
            ...scope,
            intent_id: request.body.intent_id,
            actor_id: ctx.actorId,
          },
          select: { id: true },
        }))
      )
        throw new ForbiddenException();
      return cached;
    });
  });
}
