import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { IndicatorScope } from './participation-indicators.service';
import { assertPermittedInputs } from './participation-indicator.helper';
import {
  listDefinitionDrafts,
  listDefinitionVersions,
} from './participation-definition-reads.helper';
import {
  DefinitionPageQuery,
  ParticipationDefinitionDraft,
  ParticipationDefinitionLifecycleStore,
  ParticipationDefinitionPublication,
} from './participation-definition-lifecycle.helper';
import {
  definitionLeaf,
  draftData,
  toDefinitionDraft,
} from './participation-definition-persistence.helper';

function conflict(): ConflictException {
  return new ConflictException({ code: 'INDICATOR.DEFINITION.CONFLICT' });
}

@Injectable()
export class ParticipationDefinitionPrismaStore extends ParticipationDefinitionLifecycleStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  listDrafts(scope: IndicatorScope, query: DefinitionPageQuery) {
    return listDefinitionDrafts(this.prisma, scope, query);
  }

  listVersions(scope: IndicatorScope, query: DefinitionPageQuery) {
    return listDefinitionVersions(this.prisma, scope, query);
  }

  async createDraft(
    scope: IndicatorScope,
    draft: Omit<ParticipationDefinitionDraft, 'id'>,
  ) {
    // Held at the write too: no caller stores a code outside the closed list.
    assertPermittedInputs(draft.inputs);
    return withNaturalKeyLock(
      this.prisma,
      'participation-definition',
      [scope.tenantId, scope.organizationId],
      async (tx) => {
        const leaf = definitionLeaf(scope);
        const prior = await tx.participation_definition_drafts.findFirst({
          where: { ...leaf, intent_id: draft.intentId },
        });
        if (prior) {
          if (
            JSON.stringify(draftData(scope, toDefinitionDraft(prior))) !==
            JSON.stringify(draftData(scope, draft))
          )
            throw conflict();
          return { draftId: prior.id };
        }
        if (draft.baseDefinitionId !== null) {
          const base = await tx.participation_indicator_definitions.findFirst({
            where: {
              ...leaf,
              id: draft.baseDefinitionId,
              code: draft.code,
              approved_by: { not: null },
            },
          });
          if (!base) throw conflict();
        }
        const created = await tx.participation_definition_drafts.create({
          data: draftData(scope, draft),
          select: { id: true },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: scope.tenantId,
            school_id: scope.organizationId,
            user_id: draft.createdBy,
            action: 'participation.definition.drafted',
            resource_type: 'participation_definition_draft',
            resource_id: created.id,
            changes: {},
            status: 'success',
          },
        });
        return { draftId: created.id };
      },
    );
  }

  async findDraft(scope: IndicatorScope, draftId: string) {
    const row = await this.prisma.participation_definition_drafts.findFirst({
      where: { ...definitionLeaf(scope), id: draftId },
    });
    return row ? toDefinitionDraft(row) : null;
  }

  async publish(
    scope: IndicatorScope,
    input: ParticipationDefinitionDraft,
    publication: ParticipationDefinitionPublication,
    confirmApprover?: (tx: Prisma.TransactionClient) => Promise<void>,
  ) {
    return withNaturalKeyLock(
      this.prisma,
      'participation-definition',
      [scope.tenantId, scope.organizationId],
      async (tx) => {
        await confirmApprover?.(tx);
        const leaf = definitionLeaf(scope);
        const stored = await tx.participation_definition_drafts.findFirst({
          where: { ...leaf, id: input.id },
        });
        if (!stored)
          throw new NotFoundException({
            code: 'INDICATOR.DEFINITION.NOT_FOUND',
          });
        const draft = toDefinitionDraft(stored);
        if (draft.createdBy === publication.approvedBy) throw conflict();
        const receipt =
          await tx.participation_definition_publications.findFirst({
            where: { ...leaf, intent_id: publication.intentId },
          });
        if (
          receipt &&
          (receipt.id !== draft.id ||
            receipt.approved_by !== publication.approvedBy ||
            receipt.reason !== publication.reason ||
            receipt.evidence_ref !== publication.evidenceRef ||
            receipt.evidence_provenance !== publication.evidenceProvenance)
        )
          throw conflict();
        const existing = await tx.participation_indicator_definitions.findFirst(
          { where: { ...leaf, id: draft.id } },
        );
        if (receipt && existing)
          return { definitionId: existing.id, versionNo: existing.version_no };
        if (receipt || existing) throw conflict();
        const latest = await tx.participation_indicator_definitions.findFirst({
          where: { ...leaf, code: draft.code },
          orderBy: { version_no: 'desc' },
        });
        if (
          (latest?.id ?? null) !== draft.baseDefinitionId ||
          (latest && latest.effective_from >= draft.effectiveFrom)
        )
          throw conflict();
        if (draft.effectiveFrom < publication.approvedAt) {
          throw new UnprocessableEntityException({
            code: 'INDICATOR.DEFINITION.LATER_EVALUATIONS_ONLY',
          });
        }
        const versionNo = (latest?.version_no ?? 0) + 1;
        await tx.participation_indicator_definitions.create({
          data: {
            ...leaf,
            id: draft.id,
            code: draft.code,
            version_no: versionNo,
            inputs: draft.inputs,
            window_days: draft.windowDays,
            formula_ref: draft.formulaRef,
            permitted_use: draft.permittedUse,
            approved_by: publication.approvedBy,
            effective_from: draft.effectiveFrom,
            effective_to: draft.effectiveTo,
          },
        });
        await tx.participation_definition_publications.create({
          data: {
            ...leaf,
            id: draft.id,
            intent_id: publication.intentId,
            created_by: draft.createdBy,
            approved_by: publication.approvedBy,
            approved_at: publication.approvedAt,
            reason: publication.reason,
            evidence_ref: publication.evidenceRef,
            evidence_provenance: publication.evidenceProvenance,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: scope.tenantId,
            school_id: scope.organizationId,
            user_id: publication.approvedBy,
            action: 'participation.definition.published',
            resource_type: 'participation_indicator_definition',
            resource_id: draft.id,
            changes: {
              version_no: versionNo,
              supersedes_id: draft.baseDefinitionId,
            },
            status: 'success',
          },
        });
        return { definitionId: draft.id, versionNo };
      },
    );
  }
}
