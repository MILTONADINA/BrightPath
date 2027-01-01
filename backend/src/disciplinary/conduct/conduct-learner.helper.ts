import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

type Students = Pick<Prisma.TransactionClient, 'students'>;

/** Any learner record linked to this person, whatever its status. */
export async function isLearner(
  client: Students,
  tenantId: string,
  personId: string,
): Promise<boolean> {
  const row = await client.students.findFirst({
    where: { tenant_id: tenantId, profile_id: personId },
    select: { id: true },
  });
  return row !== null;
}

/** FR-030: a learner never receives a conduct assignment. PROVISIONAL. */
export async function refuseLearnerAssignee(
  client: Students,
  tenantId: string,
  personId: string,
): Promise<void> {
  if (await isLearner(client, tenantId, personId))
    throw new UnprocessableEntityException({
      code: 'CONDUCT.ASSIGNEE.LEARNER',
    });
}

/** FR-030: nobody drafts, approves or ends what is about themselves. */
export async function refuseOwnCase(
  client: Students,
  tenantId: string,
  studentId: string,
  actorId: string,
): Promise<void> {
  const own = await client.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, profile_id: actorId },
    select: { id: true },
  });
  if (own) throw new ForbiddenException({ code: 'CONDUCT.AUTHORITY.DENIED' });
}
