import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { beforeEffect } from './tertiary-authority.helper';
import { stateConflict } from './tertiary-db.helper';
import { scopeWhere, type TertiaryCtx } from './tertiary-scope.helper';

type Applicant = { applicant_ref: string; applicant_user_id: string | null };
type Reader = Pick<
  Prisma.TransactionClient,
  'students' | 'learner_relationships' | 'profiles'
>;

/** A supplied principal can add a conflict but cannot hide a stored one. */
export async function applicantIdentity(
  db: Reader,
  ctx: TertiaryCtx,
  row: Applicant,
) {
  const id = row.applicant_ref;
  const scope = scopeWhere(ctx);
  if (row.applicant_user_id === ctx.actorId || id === ctx.actorId)
    return 'self';
  if (!isUUID(id)) return 'missing';
  const learner = await db.students.findFirst({
    where: { ...scope, id },
    select: { profile_id: true },
  });
  if (learner) {
    if (learner.profile_id === ctx.actorId) return 'self';
    const party = await db.learner_relationships.findFirst({
      where: {
        ...scope,
        learner_id: id,
        party_type: 'principal',
        party_id: ctx.actorId,
      },
      select: { id: true },
    });
    if (party) return 'self';
    if (
      !learner.profile_id ||
      (row.applicant_user_id && learner.profile_id !== row.applicant_user_id)
    )
      return 'missing';
    return 'other';
  }
  const profile = await db.profiles.findFirst({
    where: { ...scope, id },
    select: { id: true },
  });
  return profile?.id === id &&
    (!row.applicant_user_id || row.applicant_user_id === id)
    ? 'other'
    : 'missing';
}

export async function requireOtherApplicant(
  db: Reader,
  ctx: TertiaryCtx,
  row: Applicant,
) {
  const identity = await applicantIdentity(db, ctx, row);
  if (identity === 'self')
    throw beforeEffect(
      new ForbiddenException('Another holder must act for this applicant.'),
    );
  if (identity === 'missing')
    throw beforeEffect(
      stateConflict(
        'The applicant is missing a matching learner or profile link in this school.',
      ),
    );
}
