import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { drafterNames } from './drafter-names.helper';
import { writeSchoolRecordAudit } from './school-record-audit.helper';
import { payloadView } from './school-record-payload.helper';
import {
  canonicalIds,
  refuse,
  type SchoolRecordActor,
  type SchoolRecordApprovers,
  type SchoolRecordDraftInput,
  type SchoolRecordDrafters,
  type SchoolRecordRules,
} from './school-record.types';

const WITH_PUBLICATION = { publication: true } as const;

type VersionRow = Prisma.school_record_versionsGetPayload<{
  include: typeof WITH_PUBLICATION;
}>;

/** The wire shape of one version. */
export function versionView(row: VersionRow) {
  return {
    id: row.id,
    school_id: row.organization_id,
    record_key: row.record_key,
    version_no: row.version_no,
    payload: payloadView(row),
    ends: row.ends,
    effective_from: row.effective_from.toISOString(),
    reason: row.reason,
    drafted_by: row.drafted_by,
    published_by: row.publication?.published_by ?? null,
    published_at: row.publication?.published_at.toISOString() ?? null,
  };
}

/** Key order never changes a request's identity. */
function digestOf(value: object): string {
  const sorted = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return createHash('sha256').update(JSON.stringify(sorted)).digest('hex');
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * feature-62 SR-001..SR-003 and SR-007: draft, publish and list one family of
 * governed school records. Every query predicates tenant and school.
 */
export class SchoolRecordLifecycle<Input extends SchoolRecordDraftInput> {
  constructor(
    protected readonly prisma: PrismaService,
    private readonly approvers: SchoolRecordApprovers,
    private readonly drafters: SchoolRecordDrafters,
    private readonly rules: SchoolRecordRules<Input>,
  ) {}

  async draft(actor: SchoolRecordActor, request: Input) {
    const input = canonicalIds(request);
    const scope = { tenantId: actor.tenantId, schoolId: input.school_id };
    const schools = await this.drafters.draftingSchools(
      actor.tenantId,
      actor.userId,
    );
    if (!schools.includes(scope.schoolId)) throw refuse('DRAFT_NOT_ALLOWED');
    const drafter = await this.prisma.staff.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.schoolId,
        user_id: actor.userId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!drafter) throw refuse('NOT_SCHOOL_STAFF');

    const { family } = this.rules;
    const digest = digestOf({ ...input, family, actor: actor.userId });
    const replayed = await this.replayDraft(actor, input.intent_id, digest);
    if (replayed) return replayed;

    // SR-005: references are proven inside the school before any old row answers.
    const { subjectUserId, fields } = await this.rules.check(
      this.prisma,
      scope,
      input,
    );
    if (await this.rules.existingRow(this.prisma, scope, input))
      throw refuse('EXISTING_ROW_UNRECONCILED');
    if (subjectUserId === actor.userId) throw refuse('SELF_ASSIGNMENT');

    const series = {
      tenant_id: scope.tenantId,
      organization_id: scope.schoolId,
      family,
      record_key: this.rules.key(input, scope),
    };
    const latest = await this.prisma.school_record_versions.findFirst({
      where: series,
      orderBy: { version_no: 'desc' },
      select: { version_no: true },
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.school_record_versions.create({
          data: {
            ...series,
            version_no: (latest?.version_no ?? 0) + 1,
            ...fields,
            subject_user_id: subjectUserId,
            ends: input.ends ?? false,
            effective_from: new Date(input.effective_from),
            reason: input.reason,
            drafted_by: actor.userId,
            intent_id: input.intent_id,
            intent_digest: digest,
          },
          include: WITH_PUBLICATION,
        });
        await writeSchoolRecordAudit(tx, actor, 'school_record.drafted', row);
        return versionView(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.replayDraft(actor, input.intent_id, digest);
      if (raced) return raced;
      throw refuse('VERSION_CONFLICT');
    }
  }

  private async replayDraft(
    actor: SchoolRecordActor,
    intentId: string,
    digest: string,
  ) {
    const row = await this.prisma.school_record_versions.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: intentId },
      include: WITH_PUBLICATION,
    });
    if (!row) return null;
    if (row.intent_digest !== digest) throw refuse('INTENT_REUSED');
    return versionView(row);
  }

  async publish(
    actor: SchoolRecordActor,
    id: string,
    request: { school_id: string; intent_id: string },
  ) {
    const versionId = id.toLowerCase();
    const input = canonicalIds(request);
    const { family } = this.rules;
    // Asked before any read, so an unnamed caller learns nothing.
    const named = await this.approvers.isNamedApprover(
      input.school_id,
      family,
      actor.userId,
    );
    if (!named) throw refuse('APPROVER_NOT_NAMED');
    const version = await this.find(actor, input.school_id, versionId);
    if (
      version.drafted_by === actor.userId ||
      version.subject_user_id === actor.userId
    )
      throw refuse('SELF_PUBLISH');
    if (version.publication) return this.replayPublish(actor, version, input);

    const used = await this.prisma.school_record_publications.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: input.intent_id },
      select: { version_id: true },
    });
    if (used) throw refuse('INTENT_REUSED');
    const series = {
      tenant_id: actor.tenantId,
      organization_id: input.school_id,
      family,
      record_key: version.record_key,
    };
    const published = await this.prisma.school_record_versions.findFirst({
      where: { ...series, publication: { isNot: null } },
      orderBy: { version_no: 'desc' },
      select: { version_no: true },
    });
    if (published && published.version_no > version.version_no)
      throw refuse('STALE_VERSION');
    try {
      await this.prisma.$transaction(async (tx) => {
        // Asked again under the grant lock: withdrawn since means refused.
        if (
          !(await this.approvers.isNamedApprover(
            input.school_id,
            family,
            actor.userId,
            tx,
          ))
        )
          throw refuse('APPROVER_NOT_NAMED');
        await tx.school_record_publications.create({
          data: {
            version_id: version.id,
            tenant_id: actor.tenantId,
            organization_id: input.school_id,
            published_by: actor.userId,
            intent_id: input.intent_id,
          },
        });
        if (!published) await this.rules.onFirstPublication?.(tx, version);
        await writeSchoolRecordAudit(
          tx,
          actor,
          'school_record.published',
          version,
        );
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
    const after = await this.find(actor, input.school_id, versionId);
    return this.replayPublish(actor, after, input);
  }

  private async find(
    actor: SchoolRecordActor,
    schoolId: string,
    versionId: string,
  ): Promise<VersionRow> {
    const row = await this.prisma.school_record_versions.findFirst({
      where: {
        id: versionId,
        tenant_id: actor.tenantId,
        organization_id: schoolId,
        family: this.rules.family,
      },
      include: WITH_PUBLICATION,
    });
    if (!row) throw refuse('NOT_FOUND');
    return row;
  }

  /** The same approver and intent get the first result; anyone else does not. */
  private replayPublish(
    actor: SchoolRecordActor,
    version: VersionRow,
    input: { intent_id: string },
  ) {
    // Still unpublished after a unique collision: another write won a race.
    if (!version.publication) throw refuse('VERSION_CONFLICT');
    if (
      version.publication.published_by !== actor.userId ||
      version.publication.intent_id !== input.intent_id
    )
      throw refuse('ALREADY_PUBLISHED');
    return versionView(version);
  }

  async list(
    actor: SchoolRecordActor,
    request: { school_id: string; limit?: number; cursor?: string },
  ) {
    const query = canonicalIds(request);
    const schools = await this.drafters.draftingSchools(
      actor.tenantId,
      actor.userId,
    );
    const allowed =
      schools.includes(query.school_id) ||
      (await this.approvers.isNamedApprover(
        query.school_id,
        this.rules.family,
        actor.userId,
      ));
    if (!allowed) throw refuse('READ_NOT_ALLOWED');
    const limit = Math.min(query.limit ?? 50, 100);
    const rows = await this.prisma.school_record_versions.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: query.school_id,
        family: this.rules.family,
        ...(query.cursor && { id: { gt: query.cursor } }),
      },
      include: WITH_PUBLICATION,
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      data: await this.forReview(actor.tenantId, query.school_id, page),
      meta: {
        limit,
        nextCursor: rows.length > limit ? page[page.length - 1].id : null,
      },
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  /**
   * SR-014: a draft is listed with who drafted it and the published version it
   * would follow, so the second person reads what changes. Same school only.
   */
  private async forReview(
    tenantId: string,
    schoolId: string,
    page: VersionRow[],
  ) {
    const drafts = page.filter((row) => !row.publication);
    if (drafts.length === 0) return page.map(versionView);
    const keys = [...new Set(drafts.map((row) => row.record_key))];
    const [names, current] = await Promise.all([
      drafterNames(
        this.prisma,
        tenantId,
        [schoolId],
        drafts.map((row) => row.drafted_by),
      ),
      this.prisma.school_record_versions.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: schoolId,
          family: this.rules.family,
          record_key: { in: keys },
          publication: { isNot: null },
        },
        include: WITH_PUBLICATION,
        orderBy: [{ record_key: 'asc' }, { version_no: 'desc' }],
        distinct: ['record_key'],
        take: keys.length,
      }),
    ]);
    const inForce = new Map(current.map((row) => [row.record_key, row]));
    return page.map((row) => {
      if (row.publication) return versionView(row);
      const now = inForce.get(row.record_key);
      return {
        ...versionView(row),
        drafted_by_name: names.get(row.drafted_by),
        ...(now && {
          in_force: {
            version_no: now.version_no,
            payload: payloadView(now),
            ends: now.ends,
          },
        }),
      };
    });
  }
}
