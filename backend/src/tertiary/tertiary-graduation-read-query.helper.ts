import type { PrismaService } from '../prisma/prisma.service';
import { keysetPage } from './tertiary-db.helper';
import {
  ATTENDANCE_READ_SELECT,
  AWARD_READ_SELECT,
  CERTIFICATE_EVENT_READ_SELECT,
  CERTIFICATE_READ_SELECT,
  CLASSIFICATION_READ_SELECT,
  CLEARANCE_READ_SELECT,
  GRADUATION_HISTORY_MAX,
  REGISTRATION_EVENT_READ_SELECT,
  REGISTRATION_READ_SELECT,
  awardReadView,
  certificateReadView,
  clearanceReadView,
  registrationReadView,
  successorIndex,
  type ClassificationReadRow,
} from './tertiary-graduation-read.helper';
import { scopeWhere, type TertiaryCtx } from './tertiary-scope.helper';
import type {
  TertiaryGraduationAwardListQueryDto,
  TertiaryGraduationCertificateListQueryDto,
  TertiaryGraduationClearanceListQueryDto,
  TertiaryGraduationRegistrationListQueryDto,
} from './dto/tertiary-graduation-read.dto';

/**
 * Prisma reads behind the graduation read service (feature 84, US-84.9,
 * US-84.10). Every query carries the tenant AND school-leaf predicate from
 * `scopeWhere(ctx)` plus its own resource predicate: Prisma connects as
 * service_role and bypasses RLS, so this predicate is the isolation boundary.
 * Each secondary read is keyed by the ids of the page already read and is
 * bounded by the page size or by GRADUATION_HISTORY_MAX.
 */

type Db = Pick<
  PrismaService,
  | 'tertiary_awards'
  | 'tertiary_award_classifications'
  | 'tertiary_clearances'
  | 'tertiary_ceremony_registrations'
  | 'tertiary_ceremony_registration_events'
  | 'tertiary_ceremony_attendance'
  | 'tertiary_certificates'
  | 'tertiary_certificate_events'
>;

const ids = (rows: { id: string }[]): string[] => rows.map((row) => row.id);

const SUCCESSOR_SELECT = { id: true, supersedes_id: true } as const;

/** Successor lookup of one page: bounded, scoped, keyed by the page ids. */
function successorWhere(ctx: TertiaryCtx, predecessorIds: string[]) {
  return {
    where: { ...scopeWhere(ctx), supersedes_id: { in: predecessorIds } },
    select: SUCCESSOR_SELECT,
  };
}

/** Each predecessor has at most a few retained successors (bound: 4 per id). */
const successorTake = (count: number): number => count * 4;

const NO_SUCCESSORS: Promise<{ id: string; supersedes_id: string | null }[]> =
  Promise.resolve([]);

export async function readAwardPage(
  db: Db,
  ctx: TertiaryCtx,
  query: TertiaryGraduationAwardListQueryDto,
) {
  const page = await keysetPage(
    (window) =>
      db.tertiary_awards.findMany({
        where: {
          ...scopeWhere(ctx),
          ...(query.learner_ref ? { learner_ref: query.learner_ref } : {}),
        },
        select: AWARD_READ_SELECT,
        ...window,
        take: window.take,
      }),
    query.limit,
    query.after,
  );
  const classificationIds = [
    ...new Set(page.data.map((row) => row.classification_id)),
  ];
  const [classifications, successors] = await Promise.all([
    classificationIds.length
      ? db.tertiary_award_classifications.findMany({
          where: { ...scopeWhere(ctx), id: { in: classificationIds } },
          select: CLASSIFICATION_READ_SELECT,
          take: classificationIds.length,
        })
      : Promise.resolve([] as ClassificationReadRow[]),
    page.data.length
      ? db.tertiary_awards.findMany({
          ...successorWhere(ctx, ids(page.data)),
          take: successorTake(page.data.length),
        })
      : NO_SUCCESSORS,
  ]);
  const byId = new Map<string, ClassificationReadRow>(
    classifications.map((row) => [row.id, row]),
  );
  const successorIds = successorIndex(successors);
  return {
    data: page.data.map((row) => awardReadView(row, byId, successorIds)),
    next_cursor: page.next_cursor,
  };
}

export async function readClearancePage(
  db: Db,
  ctx: TertiaryCtx,
  query: TertiaryGraduationClearanceListQueryDto,
) {
  const page = await keysetPage(
    (window) =>
      db.tertiary_clearances.findMany({
        where: {
          ...scopeWhere(ctx),
          ...(query.learner_ref ? { learner_ref: query.learner_ref } : {}),
          ...(query.kind ? { kind: query.kind } : {}),
        },
        select: CLEARANCE_READ_SELECT,
        ...window,
        take: window.take,
      }),
    query.limit,
    query.after,
  );
  const successors = successorIndex(
    page.data.length
      ? await db.tertiary_clearances.findMany({
          ...successorWhere(ctx, ids(page.data)),
          take: successorTake(page.data.length),
        })
      : [],
  );
  return {
    data: page.data.map((row) => clearanceReadView(row, successors)),
    next_cursor: page.next_cursor,
  };
}

/** Registrations of ONE ceremony (already resolved in scope by the caller). */
export async function readRegistrationPage(
  db: Db,
  ctx: TertiaryCtx,
  ceremonyId: string,
  query: TertiaryGraduationRegistrationListQueryDto,
) {
  const page = await keysetPage(
    (window) =>
      db.tertiary_ceremony_registrations.findMany({
        where: {
          ...scopeWhere(ctx),
          ceremony_id: ceremonyId,
          ...(query.state ? { state: query.state } : {}),
        },
        select: REGISTRATION_READ_SELECT,
        ...window,
        take: window.take,
      }),
    query.limit,
    query.after,
    ['state'],
  );
  const registrationIds = ids(page.data);
  if (registrationIds.length === 0) {
    return {
      data: [],
      next_cursor: page.next_cursor,
      history_truncated: false,
    };
  }
  const history = {
    ...scopeWhere(ctx),
    registration_id: { in: registrationIds },
  };
  const [events, attendance] = await Promise.all([
    db.tertiary_ceremony_registration_events.findMany({
      where: history,
      select: REGISTRATION_EVENT_READ_SELECT,
      orderBy: { created_at: 'asc' },
      take: GRADUATION_HISTORY_MAX + 1,
    }),
    db.tertiary_ceremony_attendance.findMany({
      where: { ...history, ceremony_id: ceremonyId },
      select: ATTENDANCE_READ_SELECT,
      orderBy: { version_no: 'asc' },
      take: GRADUATION_HISTORY_MAX + 1,
    }),
  ]);
  const truncated =
    events.length > GRADUATION_HISTORY_MAX ||
    attendance.length > GRADUATION_HISTORY_MAX;
  const keptEvents = events.slice(0, GRADUATION_HISTORY_MAX);
  const keptAttendance = attendance.slice(0, GRADUATION_HISTORY_MAX);
  return {
    data: page.data.map((row) =>
      registrationReadView(row, keptEvents, keptAttendance),
    ),
    next_cursor: page.next_cursor,
    history_truncated: truncated,
  };
}

export async function readCertificatePage(
  db: Db,
  ctx: TertiaryCtx,
  query: TertiaryGraduationCertificateListQueryDto,
) {
  const page = await keysetPage(
    (window) =>
      db.tertiary_certificates.findMany({
        where: {
          ...scopeWhere(ctx),
          ...(query.award_id ? { award_id: query.award_id } : {}),
        },
        select: CERTIFICATE_READ_SELECT,
        ...window,
        take: window.take,
      }),
    query.limit,
    query.after,
  );
  const certificateIds = ids(page.data);
  if (certificateIds.length === 0) {
    return {
      data: [],
      next_cursor: page.next_cursor,
      history_truncated: false,
    };
  }
  const [events, successors] = await Promise.all([
    db.tertiary_certificate_events.findMany({
      where: {
        ...scopeWhere(ctx),
        certificate_id: { in: certificateIds },
        event: { in: ['REVOKED', 'SUPERSEDED'] },
      },
      select: CERTIFICATE_EVENT_READ_SELECT,
      orderBy: { created_at: 'asc' },
      take: GRADUATION_HISTORY_MAX + 1,
    }),
    db.tertiary_certificates.findMany({
      ...successorWhere(ctx, certificateIds),
      take: successorTake(certificateIds.length),
    }),
  ]);
  const kept = events.slice(0, GRADUATION_HISTORY_MAX);
  const successorIds = successorIndex(successors);
  return {
    data: page.data.map((row) => certificateReadView(row, kept, successorIds)),
    next_cursor: page.next_cursor,
    history_truncated: events.length > GRADUATION_HISTORY_MAX,
  };
}
