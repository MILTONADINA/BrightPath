import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** The authenticated principal, as the guards publish it. */
export interface CatalogueActor {
  userId: string;
  tenantId: string;
}

export interface CatalogueDrafter extends CatalogueActor {
  authorize: (tx: Prisma.TransactionClient) => Promise<void>;
}

export async function checkChoice(
  tx: Prisma.TransactionClient,
  tenantId: string,
  dto: { organization_id: string; subject_code: string },
) {
  const school = await tx.organizations.findFirst({
    where: { id: dto.organization_id, tenant_id: tenantId, type: 'school' },
    select: { id: true },
  });
  if (!school) beforeAppend(refusals.schoolNotFound());
  const choices = await tx.subjects.findMany({
    where: subjectScope(tenantId, dto.organization_id),
    select: { code: true },
    take: 101,
  });
  if (choices.length > 100) beforeAppend(refusals.overflow());
  if (!choices.some(({ code }) => code === dto.subject_code))
    beforeAppend(refusals.subjectUnknown());
}

export function subjectScope(tenant_id: string, school: string) {
  return {
    tenant_id,
    is_active: true,
    OR: [{ source_organization_id: null }, { source_organization_id: school }],
  };
}

export function beforeAppend(error: unknown): never {
  if (error instanceof Error)
    Object.defineProperty(error, 'provenNoEffect', { value: true });
  throw error;
}

export const refusals = {
  overflow: () =>
    new UnprocessableEntityException({
      code: 'SUBJECT_CATALOGUE_TOO_MANY_CHOICES',
      message: 'More than 100 active subjects are available.',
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
  cohortRequired: () =>
    new UnprocessableEntityException({
      code: 'SUBJECT_CATALOGUE_COHORT_REQUIRED',
      message: 'Choose exactly one grade level or programme',
    }),
  cohortUnknown: () =>
    new UnprocessableEntityException({
      code: 'SUBJECT_CATALOGUE_COHORT_UNKNOWN',
      message: 'No active grade level or programme of this school has this id',
    }),
  dateBeforeCurrent: () =>
    new ConflictException({
      code: 'SUBJECT_CATALOGUE_EFFECTIVE_DATE_BEFORE_CURRENT',
      message: 'The date is before that of the published version',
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
