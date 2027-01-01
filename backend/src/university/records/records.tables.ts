/** The four product tables as the version tables of the shared draft flow. */
import type { Prisma } from '@prisma/client';
import type { VersionTable } from '../../institution-rules/institution-rules-drafts.families';
import type { Db } from '../../institution-rules/institution-rules-scope.helper';
import type { RecordFamily } from './records.families';

type Scope = { tenant_id: string; organization_id: string };

export interface RecordRow {
  id: string;
  draft_id: string;
  subject_id: string;
  withdrawn_at: Date | null;
}

export interface RecordTable extends Pick<
  VersionTable,
  'findPublished' | 'findLatest' | 'create'
> {
  resourceType: string;
  page: (
    db: Db,
    scope: Scope,
    after: string | undefined,
    take: number,
  ) => Promise<RecordRow[]>;
  find: (db: Db, scope: Scope, id: string) => Promise<RecordRow | null>;
  /** Marks the live rows of one subject (or one row) withdrawn. */
  withdraw: (
    tx: Prisma.TransactionClient,
    scope: Scope,
    row: RecordRow,
    by: { userId: string; reason: string },
  ) => Promise<number>;
}

const day = (value: unknown) => new Date(`${String(value)}T00:00:00.000Z`);

const pageArgs = (scope: Scope, after: string | undefined, take: number) => ({
  where: {
    ...scope,
    draft_id: { not: null },
    ...(after ? { id: { gt: after } } : {}),
  },
  orderBy: { id: 'asc' as const },
  take,
});

const row = (found: {
  id: string;
  draft_id: string | null;
  subject_id: string | null;
  withdrawn_at?: Date | null;
  revoked_at?: Date | null;
}): RecordRow => ({
  id: found.id,
  draft_id: found.draft_id!,
  subject_id: found.subject_id!,
  withdrawn_at: found.withdrawn_at ?? found.revoked_at ?? null,
});

const numbered = (
  found: { id: string; version_no: number | null } | null,
): { id: string; version_no: number } | null =>
  found ? { id: found.id, version_no: found.version_no! } : null;

const latestArgs = (scope: Scope, subjectId: string) => ({
  where: { ...scope, subject_id: subjectId },
  orderBy: { version_no: 'desc' as const },
  select: { id: true, version_no: true },
});

const publishedArgs = (scope: Scope, draftId: string) => ({
  where: { ...scope, draft_id: draftId },
  select: { id: true, version_no: true },
});

const withdrawal = (by: { userId: string; reason: string }) => ({
  withdrawn_by: by.userId,
  withdrawal_reason: by.reason,
});

const qualifications: RecordTable = {
  resourceType: 'tertiary_lecturer_qualifications',
  findPublished: async (db, scope, draftId) =>
    numbered(
      await db.tertiary_lecturer_qualifications.findFirst(
        publishedArgs(scope, draftId),
      ),
    ),
  findLatest: async (db, scope, subjectId) =>
    numbered(
      await db.tertiary_lecturer_qualifications.findFirst(
        latestArgs(scope, subjectId),
      ),
    ),
  create: async (tx, scope, draft, versionNo) => {
    const content = draft.content as Prisma.JsonObject;
    const made = await tx.tertiary_lecturer_qualifications.create({
      data: {
        ...scope,
        draft_id: draft.id,
        subject_id: draft.subject_id,
        version_no: versionNo,
        staff_id: content.staff_id as string,
        programme_key: content.programme_key as string,
        effective_from: day(content.effective_from),
        effective_to: content.effective_to ? day(content.effective_to) : null,
      },
    });
    return { id: made.id, version_no: versionNo };
  },
  page: async (db, scope, after, take) =>
    (
      await db.tertiary_lecturer_qualifications.findMany(
        pageArgs(scope, after, take),
      )
    ).map(row),
  find: async (db, scope, id) => {
    const found = await db.tertiary_lecturer_qualifications.findFirst({
      where: { ...scope, id, draft_id: { not: null } },
    });
    return found ? row(found) : null;
  },
  withdraw: async (tx, scope, target, by) =>
    (
      await tx.tertiary_lecturer_qualifications.updateMany({
        where: { ...scope, id: target.id, withdrawn_at: null },
        data: { ...withdrawal(by), withdrawn_at: new Date() },
      })
    ).count,
};

const providers: RecordTable = {
  resourceType: 'tertiary_delivery_providers',
  findPublished: async (db, scope, draftId) =>
    numbered(
      await db.tertiary_delivery_providers.findFirst(
        publishedArgs(scope, draftId),
      ),
    ),
  findLatest: async (db, scope, subjectId) =>
    numbered(
      await db.tertiary_delivery_providers.findFirst(
        latestArgs(scope, subjectId),
      ),
    ),
  create: async (tx, scope, draft, versionNo) => {
    const content = draft.content as Prisma.JsonObject;
    const made = await tx.tertiary_delivery_providers.create({
      data: {
        ...scope,
        draft_id: draft.id,
        subject_id: draft.subject_id,
        version_no: versionNo,
        provider_code: content.provider_code as string,
        admitted_from: day(content.admitted_from),
      },
    });
    return { id: made.id, version_no: versionNo };
  },
  page: async (db, scope, after, take) =>
    (
      await db.tertiary_delivery_providers.findMany(
        pageArgs(scope, after, take),
      )
    ).map(row),
  find: async (db, scope, id) => {
    const found = await db.tertiary_delivery_providers.findFirst({
      where: { ...scope, id, draft_id: { not: null } },
    });
    return found ? row(found) : null;
  },
  withdraw: async (tx, scope, target, by) =>
    (
      await tx.tertiary_delivery_providers.updateMany({
        where: { ...scope, id: target.id, revoked_at: null },
        data: { ...withdrawal(by), revoked_at: new Date() },
      })
    ).count,
};

const evidenceNumber = (
  found: { id: string; achievement_version: number } | null,
) => (found ? { id: found.id, version_no: found.achievement_version } : null);

const evidence: RecordTable = {
  resourceType: 'tertiary_achievement_evidence',
  findPublished: async (db, scope, draftId) =>
    evidenceNumber(
      await db.tertiary_achievement_evidence.findFirst({
        where: { ...scope, draft_id: draftId },
        select: { id: true, achievement_version: true },
      }),
    ),
  findLatest: async (db, scope, subjectId) =>
    evidenceNumber(
      await db.tertiary_achievement_evidence.findFirst({
        where: { ...scope, subject_id: subjectId },
        orderBy: { achievement_version: 'desc' },
        select: { id: true, achievement_version: true },
      }),
    ),
  create: async (tx, scope, draft, versionNo) => {
    const content = draft.content as Prisma.JsonObject;
    const made = await tx.tertiary_achievement_evidence.create({
      data: {
        ...scope,
        draft_id: draft.id,
        subject_id: draft.subject_id,
        student_id: content.student_id as string,
        course_key: content.course_key as string,
        achievement_version: versionNo,
        grade_state: 'published',
        passed: content.passed === true,
      },
    });
    return { id: made.id, version_no: versionNo };
  },
  page: async (db, scope, after, take) =>
    (
      await db.tertiary_achievement_evidence.findMany(
        pageArgs(scope, after, take),
      )
    ).map(row),
  find: async (db, scope, id) => {
    const found = await db.tertiary_achievement_evidence.findFirst({
      where: { ...scope, id, draft_id: { not: null } },
    });
    return found ? row(found) : null;
  },
  // Every version of the stream: an older result must not come back.
  withdraw: async (tx, scope, target, by) =>
    (
      await tx.tertiary_achievement_evidence.updateMany({
        where: {
          ...scope,
          subject_id: target.subject_id,
          withdrawn_at: null,
        },
        data: { ...withdrawal(by), withdrawn_at: new Date() },
      })
    ).count,
};

const waivers: RecordTable = {
  resourceType: 'tertiary_prerequisite_waivers',
  findPublished: async (db, scope, draftId) =>
    numbered(
      await db.tertiary_prerequisite_waivers.findFirst(
        publishedArgs(scope, draftId),
      ),
    ),
  findLatest: async (db, scope, subjectId) =>
    numbered(
      await db.tertiary_prerequisite_waivers.findFirst(
        latestArgs(scope, subjectId),
      ),
    ),
  create: async (tx, scope, draft, versionNo) => {
    const content = draft.content as Prisma.JsonObject;
    const made = await tx.tertiary_prerequisite_waivers.create({
      data: {
        ...scope,
        draft_id: draft.id,
        subject_id: draft.subject_id,
        version_no: versionNo,
        student_id: content.student_id as string,
        course_key: content.course_key as string,
        rule_version: Number(content.rule_version),
        approved: true,
      },
    });
    return { id: made.id, version_no: versionNo };
  },
  page: async (db, scope, after, take) =>
    (
      await db.tertiary_prerequisite_waivers.findMany(
        pageArgs(scope, after, take),
      )
    ).map(row),
  find: async (db, scope, id) => {
    const found = await db.tertiary_prerequisite_waivers.findFirst({
      where: { ...scope, id, draft_id: { not: null } },
    });
    return found ? row(found) : null;
  },
  withdraw: async (tx, scope, target, by) =>
    (
      await tx.tertiary_prerequisite_waivers.updateMany({
        where: { ...scope, id: target.id, withdrawn_at: null },
        data: { ...withdrawal(by), withdrawn_at: new Date() },
      })
    ).count,
};

export const RECORD_TABLES: Record<RecordFamily, RecordTable> = {
  lecturer_qualification: qualifications,
  delivery_provider: providers,
  achievement_evidence: evidence,
  prerequisite_waiver: waivers,
};
