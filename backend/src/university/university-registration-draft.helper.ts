import {
  ConflictException,
  ForbiddenException,
  HttpException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { SaveRegistrationDraftDto } from './dto/tertiary-registration-draft.dto';
import {
  advisoryConflicts,
  type RegistrationDraftRefusal,
} from '../academic/tertiary-registration.helper';
import {
  OFFERING_UNIVERSITY_COURSE,
  offeringCourse,
} from '../common/offering-course.helper';

export const REGISTRATION_DRAFT_REFUSALS: Record<
  RegistrationDraftRefusal,
  () => HttpException
> = {
  wrong_learner_or_school: () =>
    new ForbiddenException({
      code: 'DRAFT_WRONG_LEARNER_OR_SCHOOL',
      message: 'The draft belongs to another learner or school',
    }),
  choice_mode_forbidden: () =>
    new UnprocessableEntityException({
      code: 'DRAFT_CHOICE_MODE_FORBIDDEN',
      message: 'The programme placement policy forbids this choice mode',
    }),
  stale_draft: () =>
    new ConflictException({
      code: 'DRAFT_STALE_BASE',
      message:
        'The draft changed; re-read it and retry. The prior draft is kept',
    }),
};

type Leaf = { tenant_id: string; organization_id: string };
type Selection = { offering_id: string; section_id?: string | null };

export interface RegistrationDraftView {
  status: 'saved' | 'replayed' | 'discarded' | 'none';
  draft: {
    version: number;
    choice_mode: string;
    programme_key: string;
    period_key: string;
    selections: Selection[];
    discarded: boolean;
  } | null;
  advisory_conflicts: Array<[string, string]>;
  timetable_unknown: string[];
  load: {
    course_count: number;
    credit_hundredths: number;
    contact_hundredths: number;
  };
  reserves_capacity: false;
}

/** The advisory view: overlap preview over known published slots and the exact load of the selection. */
export async function buildDraftView(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  status: RegistrationDraftView['status'],
  row: {
    version: number;
    choice_mode: string;
    programme_key: string;
    period_key: string;
    selections: unknown;
    discarded_at: Date | null;
  } | null,
): Promise<RegistrationDraftView> {
  const selections = (
    row && Array.isArray(row.selections) ? row.selections : []
  ) as Selection[];
  const ids = selections.map((s) => s.offering_id);
  const [published, offerings] = ids.length
    ? await Promise.all([
        tx.tertiary_offering_publications.findMany({
          where: { ...leaf, offering_id: { in: ids } },
          // unique (tenant_id, offering_id): one publication per selected offering.
          take: ids.length,
          select: {
            offering_id: true,
            slot_starts_at: true,
            slot_ends_at: true,
          },
        }),
        tx.course_offerings.findMany({
          where: { ...leaf, id: { in: ids } },
          take: ids.length,
          select: {
            id: true,
            courses: {
              select: {
                credit_hours: true,
                theory_hours: true,
                practical_hours: true,
              },
            },
            university_courses: OFFERING_UNIVERSITY_COURSE,
          },
        }),
      ])
    : [[], []];
  const known = published.flatMap((p) =>
    p.slot_starts_at && p.slot_ends_at
      ? [
          {
            offeringId: p.offering_id,
            startsAt: p.slot_starts_at.toISOString(),
            endsAt: p.slot_ends_at.toISOString(),
          },
        ]
      : [],
  );
  const knownIds = new Set(known.map((k) => k.offeringId));
  return {
    status,
    draft: row && {
      version: row.version,
      choice_mode: row.choice_mode,
      programme_key: row.programme_key,
      period_key: row.period_key,
      selections,
      discarded: row.discarded_at !== null && row.discarded_at !== undefined,
    },
    advisory_conflicts: advisoryConflicts(known),
    timetable_unknown: ids.filter((id) => !knownIds.has(id)),
    load: {
      course_count: offerings.length,
      credit_hundredths: offerings.reduce(
        (sum, o) => sum + offeringCourse(o).credit_hours * 100,
        0,
      ),
      contact_hundredths: offerings.reduce(
        (sum, o) =>
          sum +
          (offeringCourse(o).theory_hours + offeringCourse(o).practical_hours) *
            100,
        0,
      ),
    },
    reserves_capacity: false,
  };
}

export const draftChanged = () =>
  new ConflictException({
    code: 'DRAFT_CHANGED_CONCURRENTLY',
    message: 'The draft changed concurrently; the prior draft is kept',
  });

/** One Serializable transaction; a serialization failure becomes a coded 409. */
export async function runDraftSerializable<T>(
  prisma: PrismaService,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(fn, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2034' || error.code === 'P2002')
    ) {
      throw draftChanged();
    }
    throw error;
  }
}

export async function replaceDraft(
  tx: Prisma.TransactionClient,
  id: string,
  scope: { tenant_id: string; organization_id: string },
  baseVersion: number,
  data: Prisma.tertiary_registration_draftsUncheckedUpdateManyInput,
) {
  const moved = await tx.tertiary_registration_drafts.updateMany({
    where: { id, ...scope, version: baseVersion },
    data,
  });
  if (moved.count !== 1) throw draftChanged();
  return tx.tertiary_registration_drafts.findFirstOrThrow({
    where: { id, ...scope },
  });
}

export async function assertSelectionsAvailable(
  tx: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  dto: SaveRegistrationDraftDto,
  publishedCount: number,
): Promise<void> {
  const wanted = new Set(dto.selections.map((s) => s.offering_id));
  if (wanted.size !== dto.selections.length || publishedCount !== wanted.size) {
    throw new UnprocessableEntityException({
      code: 'DRAFT_OFFERING_NOT_AVAILABLE',
      message:
        'Every selection must be a distinct published offering of this programme and period',
    });
  }
  const sectionIds = dto.selections.flatMap((s) =>
    s.section_id ? [s.section_id] : [],
  );
  if (sectionIds.length === 0) return;
  const sections = await tx.tertiary_offering_sections.findMany({
    where: { ...leaf, id: { in: sectionIds } },
    select: { id: true, offering_id: true },
    take: sectionIds.length,
  });
  const valid = dto.selections.every(
    (s) =>
      !s.section_id ||
      sections.some(
        (sec) => sec.id === s.section_id && sec.offering_id === s.offering_id,
      ),
  );
  if (!valid) {
    throw new UnprocessableEntityException({
      code: 'DRAFT_SECTION_INVALID',
      message: 'A selected section does not belong to its offering',
    });
  }
}
