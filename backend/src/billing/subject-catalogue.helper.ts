import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export const refusals = {
  noTenant: () =>
    new ForbiddenException({
      code: 'SUBJECT_CATALOGUE_NO_TENANT',
      message: 'User not associated with a tenant',
    }),
  schoolNotFound: () =>
    new NotFoundException({
      code: 'SUBJECT_CATALOGUE_SCHOOL_NOT_FOUND',
      message: 'School not found',
    }),
  draftNotFound: () =>
    new NotFoundException({
      code: 'SUBJECT_CATALOGUE_DRAFT_NOT_FOUND',
      message: 'Draft not found',
    }),
  subjectUnknown: () =>
    new UnprocessableEntityException({
      code: 'SUBJECT_CATALOGUE_SUBJECT_UNKNOWN',
      message: 'No active subject has this code',
    }),
  keyReused: () =>
    new ConflictException({
      code: 'SUBJECT_CATALOGUE_KEY_REUSED',
      message: 'This Idempotency-Key was already used for a different request',
    }),
  selfPublish: () =>
    new ForbiddenException({
      code: 'SUBJECT_CATALOGUE_SELF_PUBLISH_REFUSED',
      message:
        'You drafted this record. Invite and name another person as approver to publish it.',
    }),
  approverRequired: () =>
    new ForbiddenException({
      code: 'SUBJECT_CATALOGUE_APPROVER_REQUIRED',
      message:
        'Only an approver named by the school can publish. Invite and name an approver.',
    }),
  staleBase: () =>
    new ConflictException({
      code: 'SUBJECT_CATALOGUE_STALE_BASE',
      message: 'This subject changed after the draft was made; draft it again',
    }),
  alreadyPublished: () =>
    new ConflictException({
      code: 'SUBJECT_CATALOGUE_ALREADY_PUBLISHED',
      message: 'This draft is already published',
    }),
  concurrent: () =>
    new ConflictException({
      code: 'SUBJECT_CATALOGUE_CHANGED_CONCURRENTLY',
      message: 'The subject catalogue changed concurrently; re-read and retry',
    }),
};

export async function tenantOf(
  prisma: PrismaService,
  userId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) throw refusals.noTenant();
  return profile.tenant_id;
}

/** A unique-key loser of two concurrent writes gets a stable conflict. */
export async function appendOnce<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw refusals.concurrent();
    }
    throw error;
  }
}
