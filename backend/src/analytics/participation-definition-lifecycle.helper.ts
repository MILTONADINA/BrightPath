import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { IndicatorScope } from './participation-indicators.service';
import { assertUsableDefinition } from './participation-indicator.helper';
import type { KeysetPage } from './analytics-keyset-page.helper';

export interface DefinitionEvidence {
  reason: string;
  evidenceRef: string;
  evidenceProvenance: string;
}

export interface ParticipationDefinitionInput extends DefinitionEvidence {
  intentId: string;
  code: string;
  inputs: string[];
  windowDays: number;
  formulaRef: string;
  permittedUse: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  baseDefinitionId: string | null;
}

export interface ParticipationDefinitionDraft extends ParticipationDefinitionInput {
  id: string;
  createdBy: string;
}

export interface ParticipationDefinitionPublication extends DefinitionEvidence {
  intentId: string;
  approvedBy: string;
  approvedAt: Date;
}

export interface ParticipationDefinitionPublished {
  definitionId: string;
  versionNo: number;
}

export interface DefinitionPageQuery {
  limit?: number;
  after?: string;
}

/** FR-017: a listed draft says whether it has been published. */
export type ListedDefinitionDraft = ParticipationDefinitionDraft & {
  status: 'DRAFT' | 'PUBLISHED';
};

export interface ListedDefinitionVersion {
  definitionId: string;
  code: string;
  version: number;
  inputs: string[];
  windowDays: number;
  formulaRef: string;
  permittedUse: string;
  approvedBy: string | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

export abstract class ParticipationDefinitionLifecycleStore {
  abstract listDrafts(
    scope: IndicatorScope,
    query: DefinitionPageQuery,
  ): Promise<KeysetPage<ListedDefinitionDraft>>;
  abstract listVersions(
    scope: IndicatorScope,
    query: DefinitionPageQuery,
  ): Promise<KeysetPage<ListedDefinitionVersion>>;
  abstract createDraft(
    scope: IndicatorScope,
    draft: Omit<ParticipationDefinitionDraft, 'id'>,
  ): Promise<{ draftId: string }>;
  abstract findDraft(
    scope: IndicatorScope,
    draftId: string,
  ): Promise<ParticipationDefinitionDraft | null>;
  abstract publish(
    scope: IndicatorScope,
    draft: ParticipationDefinitionDraft,
    publication: ParticipationDefinitionPublication,
    /** Runs inside the write transaction and throws to publish nothing. */
    confirmApprover?: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<ParticipationDefinitionPublished>;
}

export function assertDefinitionEvidence(evidence: DefinitionEvidence): void {
  for (const value of [
    evidence.reason,
    evidence.evidenceRef,
    evidence.evidenceProvenance,
  ]) {
    if (typeof value !== 'string' || !value.trim()) throw invalid();
  }
}

export function assertDefinitionInput(
  input: ParticipationDefinitionInput,
): void {
  assertDefinitionEvidence(input);
  if (
    !input.intentId ||
    !input.code.trim() ||
    !input.permittedUse.trim() ||
    !Number.isInteger(input.windowDays) ||
    input.windowDays < 1 ||
    input.windowDays > 366 ||
    !Number.isFinite(input.effectiveFrom.getTime()) ||
    (input.effectiveTo !== null &&
      (!Number.isFinite(input.effectiveTo.getTime()) ||
        input.effectiveTo <= input.effectiveFrom)) ||
    new Set(input.inputs).size !== input.inputs.length
  )
    throw invalid();
  // Reuse the consumer's supported formula/input contract. This hypothetical
  // fact is validation only; no approval or policy value is persisted here.
  assertUsableDefinition(
    {
      id: '',
      code: input.code,
      version: 1,
      inputs: input.inputs,
      windowDays: input.windowDays,
      formulaRef: input.formulaRef,
      permittedUse: input.permittedUse,
      approvedBy: 'validation-only',
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
    },
    input.effectiveFrom,
  );
}

function invalid(): BadRequestException {
  return new BadRequestException({ code: 'INDICATOR.DEFINITION.INVALID' });
}
