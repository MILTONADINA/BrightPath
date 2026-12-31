import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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
  refusals,
  type CatalogueActor,
} from './subject-catalogue.helper';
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
    { userId, tenantId }: CatalogueActor,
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
    const prior = await this.prisma.subject_catalogue_drafts.findFirst({
      where: { ...scope, intent_id: key },
    });
    if (prior) {
      const same = Object.entries(content).every(
        ([field, value]) => prior[field as keyof typeof content] === value,
      );
      if (!same || prior.drafted_by !== userId) throw refusals.keyReused();
      return prior;
    }
    const school = await this.prisma.organizations.findFirst({
      where: {
        id: dto.organization_id,
        tenant_id: tenantId,
        type: 'school',
      },
      select: { id: true },
    });
    if (!school) throw refusals.schoolNotFound();
    const subject = await this.prisma.subjects.findFirst({
      where: { tenant_id: tenantId, code: dto.subject_code, is_active: true },
      select: { id: true },
    });
    if (!subject) throw refusals.subjectUnknown();
    return appendOnce(() =>
      this.prisma.$transaction(async (tx) => {
        const row = await tx.subject_catalogue_drafts.create({
          data: { ...scope, ...content, drafted_by: userId, intent_id: key },
        });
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
      }),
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
    if (!draft) throw refusals.draftNotFound();
    if (draft.drafted_by === userId) throw refusals.selfPublish();
    return appendOnce(() =>
      this.prisma.$transaction(async (tx) => {
        // Asked on the writing transaction: the grant lock is held to commit.
        const named = await this.approvers.isNamedApprover(
          dto.organization_id,
          SUBJECT_CATALOGUE_APPROVER_FAMILY,
          userId,
          tx,
        );
        if (!named) throw refusals.approverRequired();
        return publishInTransaction(tx, scope, draft, userId, key);
      }),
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
          where: { tenant_id: tenantId, is_active: true },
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
