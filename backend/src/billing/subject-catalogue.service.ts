import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type {
  DraftSubjectCatalogueDto,
  ListSubjectCatalogueDto,
  SubjectCatalogueSchoolDto,
} from './dto/subject-catalogue.dto';
import {
  SUBJECT_CATALOGUE_APPROVERS,
  SUBJECT_CATALOGUE_APPROVER_FAMILY,
  type SubjectCatalogueApprovers,
} from './subject-catalogue.ports';
import {
  appendOnce,
  beforeAppend,
  subjectScope,
  refusals,
  type CatalogueActor,
  type CatalogueDrafter,
  checkChoice,
} from './subject-catalogue.helper';
import { answeredDraft, bindIntent } from './subject-catalogue-intent.helper';
import { publishInTransaction } from './subject-catalogue-publish.helper';

/** STRUCT-SUBJ-001..004: a school's append-only core-subject designation. */
@Injectable()
export class SubjectCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(SUBJECT_CATALOGUE_APPROVERS)
    private readonly approvers: SubjectCatalogueApprovers,
  ) {}

  async draft(
    { userId, tenantId, authorize }: CatalogueDrafter,
    dto: DraftSubjectCatalogueDto,
    key: string,
  ) {
    const scope = {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
    };
    const content = {
      subject_code: dto.subject_code,
      is_core: dto.is_core,
      base_version: dto.base_version,
      reason: dto.reason,
    };
    return appendOnce(() =>
      withNaturalKeyLock(
        this.prisma,
        'subject-designation',
        [tenantId, dto.organization_id, dto.subject_code],
        async (tx) => {
          await authorize(tx).catch(beforeAppend);
          const prior = await answeredDraft(tx, scope, key);
          if (prior) {
            const same = Object.entries(content).every(
              ([field, value]) =>
                prior[field as keyof typeof content] === value,
            );
            if (!same || prior.drafted_by !== userId)
              beforeAppend(refusals.keyReused());
            return prior;
          }
          await checkChoice(tx, tenantId, dto);
          const newest = await tx.subject_catalogue_drafts.findFirst({
            where: { ...scope, subject_code: dto.subject_code },
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          });
          if (
            newest &&
            newest.drafted_by === userId &&
            newest.is_core === content.is_core &&
            newest.reason === content.reason &&
            newest.base_version === content.base_version &&
            !(await tx.subject_catalogue_versions.findFirst({
              where: { ...scope, draft_id: newest.id },
            }))
          ) {
            await bindIntent(tx, newest, key);
            return newest;
          }
          const row = await tx.subject_catalogue_drafts.create({
            data: { ...scope, ...content, drafted_by: userId, intent_id: key },
          });
          await bindIntent(tx, row, key);
          await writeAuditWithFact(tx, {
            data: {
              tenant_id: tenantId,
              user_id: userId,
              action: 'subject_catalogue.drafted',
              resource_type: 'subject_catalogue_draft',
              resource_id: row.id,
              school_id: dto.organization_id,
              changes: content,
              status: 'success',
            },
          });
          return row;
        },
      ),
    );
  }

  async publish(
    { userId, tenantId }: CatalogueActor,
    draftId: string,
    dto: SubjectCatalogueSchoolDto,
    key: string,
  ) {
    const scope = {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
    };
    const draft = await this.prisma.subject_catalogue_drafts.findFirst({
      where: { ...scope, id: draftId },
    });
    if (!draft) beforeAppend(refusals.draftNotFound());
    if (draft.drafted_by === userId) beforeAppend(refusals.selfPublish());
    return appendOnce(() =>
      withNaturalKeyLock(
        this.prisma,
        'subject-designation',
        [tenantId, dto.organization_id, draft.subject_code],
        async (tx) => {
          // Asked on the writing transaction: the grant lock is held to commit.
          const named = await this.approvers.isNamedApprover(
            dto.organization_id,
            SUBJECT_CATALOGUE_APPROVER_FAMILY,
            userId,
            tx,
          );
          if (!named) beforeAppend(refusals.approverRequired());
          return publishInTransaction(tx, scope, draft, userId, key);
        },
      ),
    );
  }

  /** Drafts of one school, newest first, each with its publication if any. */
  async list({ tenantId }: CatalogueActor, query: ListSubjectCatalogueDto) {
    const scope = {
      tenant_id: tenantId,
      organization_id: query.organization_id,
    };
    const limit = query.limit ?? 25;
    const [rows, total] = await Promise.all([
      this.prisma.subject_catalogue_drafts.findMany({
        where: scope,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.cursor)),
        take: limit + 1,
      }),
      this.prisma.subject_catalogue_drafts.count({ where: scope }),
    ]);
    const { data, meta } = toCursorPage(rows, limit, total);
    const versions = await this.prisma.subject_catalogue_versions.findMany({
      where: { ...scope, draft_id: { in: data.map((row) => row.id) } },
      take: data.length,
    });
    const published = new Map(versions.map((v) => [v.draft_id, v.version_no]));
    // STRUCT-SUBJ-005: the old /academic/subjects picker requires role labels.
    // Only the tenant's active codes are valid inputs to draft().
    const choices = query.cursor
      ? []
      : await this.prisma.subjects.findMany({
          where: subjectScope(tenantId, query.organization_id),
          select: { code: true, name: true },
          orderBy: { code: 'asc' },
          take: 101,
        });
    return {
      pagination: 'LIVE_KEYSET' as const,
      subjects: choices.length > 100 ? [] : choices,
      subjectsOverflow: choices.length > 100,
      data: data.map((row) => ({
        ...row,
        published_version: published.get(row.id) ?? null,
      })),
      meta,
    };
  }
}
