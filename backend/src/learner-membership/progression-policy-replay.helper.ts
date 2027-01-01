/**
 * FR-012 (e): a stored answer belongs to the school it was given in. The route's
 * guards admit the repeating request again before this runs; here the record the
 * answer names must still be one of the school that request acts in, so an answer
 * of one school is never read out in another.
 */
import type { Request } from 'express';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import type { PrismaService } from '../prisma/prisma.service';
import { membershipResourceNotFound } from './learner-membership-errors.helper';
import { policyActor } from './progression-policy-actor.helper';
import { schoolOf } from './progression-policy-references.helper';

type Scoped = ReturnType<typeof schoolOf> & { id: string };

function recordId(cached: unknown): string | null {
  const body = cached as { data?: unknown; id?: unknown } | null;
  const record = (body?.id === undefined ? body?.data : body) as {
    id?: unknown;
  } | null;
  return typeof record?.id === 'string' ? record.id : null;
}

const replayWithin =
  (
    find: (prisma: PrismaService, where: Scoped) => Promise<unknown>,
  ): ReplayView =>
  async (prisma, _tenantId, cached, context) => {
    const request = context?.switchToHttp().getRequest<Request>();
    // No request to judge the school by: the stored answer is not given.
    if (!request) throw membershipResourceNotFound();
    const id = recordId(cached);
    const where = schoolOf(policyActor(request));
    if (!id || !(await find(prisma, { ...where, id })))
      throw membershipResourceNotFound();
    return cached;
  };

export const policyVersionReplay = replayWithin((prisma, where) =>
  prisma.progression_policy_versions.findFirst({ where, select: { id: true } }),
);

export const policyReferenceReplay = replayWithin((prisma, where) =>
  prisma.progression_policy_references.findFirst({
    where,
    select: { id: true },
  }),
);
