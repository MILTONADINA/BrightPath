import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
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
  refusals,
  type CatalogueActor,
  type CatalogueDrafter,
  checkChoice,
} from './subject-catalogue.helper';
import { answeredDraft, bindIntent } from './subject-catalogue-intent.helper';
import { listDesignations } from './subject-catalogue-list.helper';
import { publishInTransaction } from './subject-catalogue-publish.helper';
import {
  checkCohort,
  cohortOf,
} from './subject-catalogue-cohort.helper';
import { draftMatches, isOpenRepeat } from './subject-catalogue-match.helper';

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
      ...cohortOf(dto),
      effective_from: new Date(`${dto.effective_from}T00:00:00.000Z`),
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
            if (!draftMatches(prior, content) || prior.drafted_by !== userId)
              beforeAppend(refusals.keyReused());
            return prior;
          }
          await checkChoice(tx, tenantId, dto);
          await checkCohort(tx, tenantId, dto.organization_id, content);
          const series = { ...scope, subject_code: dto.subject_code };
          const latest = await tx.subject_catalogue_versions.findFirst({
            where: { ...series, ...cohortOf(dto) },
            orderBy: { version_no: 'desc' },
          });
          if (
            latest?.effective_from &&
            content.effective_from < latest.effective_from
          )
            beforeAppend(refusals.dateBeforeCurrent());
          const newest = await tx.subject_catalogue_drafts.findFirst({
            where: { ...series, ...cohortOf(dto) },
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          });
          if (
            newest &&
            (await isOpenRepeat(tx, newest, userId, content))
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
    { userId, tenantId, authorize }: CatalogueDrafter,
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
          await authorize(tx).catch(beforeAppend);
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
  list({ tenantId }: CatalogueActor, query: ListSubjectCatalogueDto) {
    return listDesignations(this.prisma, tenantId, query);
  }
}
