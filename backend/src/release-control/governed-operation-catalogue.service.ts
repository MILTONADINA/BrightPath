/**
 * Feature 55 GR-08 (audit J170): the product writer of release operation
 * catalogue entries. The request names an operation id; every column comes from
 * the compiled release artifact. An entry admits nothing: manifest signatures,
 * admission and activation are unchanged.
 */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { refusal } from './governed/governed.errors';
import {
  PLATFORM_OPERATOR_AUTHORITY,
  PlatformOperatorAuthority,
  REFUSING_PLATFORM_OPERATOR,
} from './governed/governed.ports';
import { requestDigest } from './governed/governed-records.helper';
import { GovernedRecords } from './governed/governed-records.service';
import { requireOperator } from './governed/platform-record-authority';
import type { DraftRow, GovernedDb } from './governed/governed.stores';
import type { DraftCatalogueEntryDto } from './dto/governed-operation-catalogue.dto';

const FAMILY = 'operation_catalogue_entry';

export interface CompiledOperation {
  operationClass: string;
  artifactMember: string;
  binding: string;
  requirementId: string;
  acceptanceIds: string[];
  scopeKind: string;
  dataClass: string;
  effectClass: string;
  authnClass: string;
  dependencies: string[];
  gates: string[];
  auditPolicy: string;
  recoveryPath: string;
  /** The artifact's own digest of this record; never computed here. */
  digest: string;
}

export const COMPILED_OPERATION_SOURCE = Symbol('COMPILED_OPERATION_SOURCE');

/** The release artifact's own record of an operation, or null. */
export interface CompiledOperationSource {
  describe(catalogueOperationId: string): Promise<CompiledOperation | null>;
}

export const NO_COMPILED_OPERATIONS: CompiledOperationSource = {
  describe: () => Promise.resolve(null),
};

type Content = CompiledOperation & { catalogueOperationId: string };

@Injectable()
export class OperationCatalogueEntriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: GovernedRecords,
    @Optional()
    @Inject(PLATFORM_OPERATOR_AUTHORITY)
    private readonly operators: PlatformOperatorAuthority = REFUSING_PLATFORM_OPERATOR,
    @Optional()
    @Inject(COMPILED_OPERATION_SOURCE)
    private readonly source: CompiledOperationSource = NO_COMPILED_OPERATIONS,
  ) {}

  async draft(actorId: string, intentId: string, dto: DraftCatalogueEntryDto) {
    await requireOperator(this.operators, actorId, FAMILY, 'draft');
    const id = dto.catalogueOperationId;
    const content = await this.compiled(id);
    await this.assertAbsent(this.prisma, id);
    return this.records.draft({
      scope: 'platform',
      family: FAMILY,
      recordKey: id,
      content: { ...content },
      actorId,
      intentId,
    });
  }

  async publish(actorId: string, intentId: string, draftId: string) {
    await requireOperator(this.operators, actorId, FAMILY, 'publish');
    return this.records.publish(
      { scope: 'platform', family: FAMILY, draftId, actorId, intentId },
      (tx, draft) => this.project(tx, draft),
    );
  }

  async list(actorId: string, query: { limit?: number; after?: string }) {
    if (!(await this.operators.isNamedOperator(actorId, FAMILY, 'draft')))
      throw refusal('GOVERNED_OPERATOR_NOT_NAMED');
    return this.records.list('platform', FAMILY, query);
  }

  private async compiled(id: string): Promise<Content> {
    const record = await this.source.describe(id);
    if (!record?.digest) throw refusal('CATALOGUE_OPERATION_NOT_COMPILED');
    // Exactly the fields a draft stores, so the two digests compare alike.
    return {
      catalogueOperationId: id,
      operationClass: record.operationClass,
      artifactMember: record.artifactMember,
      binding: record.binding,
      requirementId: record.requirementId,
      acceptanceIds: record.acceptanceIds,
      scopeKind: record.scopeKind,
      dataClass: record.dataClass,
      effectClass: record.effectClass,
      authnClass: record.authnClass,
      dependencies: record.dependencies,
      gates: record.gates,
      auditPolicy: record.auditPolicy,
      recoveryPath: record.recoveryPath,
      digest: record.digest,
    };
  }

  private async assertAbsent(db: GovernedDb, id: string): Promise<void> {
    const entry = await db.release_operation_catalogue.findUnique({
      where: { catalogue_operation_id: id },
      select: { catalogue_operation_id: true },
    });
    if (entry) throw refusal('CATALOGUE_ENTRY_IMMUTABLE');
  }

  private async project(tx: Prisma.TransactionClient, draft: DraftRow) {
    const content = await this.compiled(draft.record_key);
    // The drafter saw one record; a rebuilt artifact may hold another.
    if (requestDigest(content) !== requestDigest(draft.content))
      throw refusal('CATALOGUE_ARTIFACT_CHANGED');
    await this.assertAbsent(tx, content.catalogueOperationId);
    await tx.release_operation_catalogue.create({
      data: {
        catalogue_operation_id: content.catalogueOperationId,
        operation_class: content.operationClass,
        artifact_member: content.artifactMember,
        binding: content.binding,
        requirement_id: content.requirementId,
        acceptance_ids: content.acceptanceIds,
        scope_kind: content.scopeKind,
        data_class: content.dataClass,
        effect_class: content.effectClass,
        authn_class: content.authnClass,
        dependencies: content.dependencies,
        gates: content.gates,
        audit_policy: content.auditPolicy,
        recovery_path: content.recoveryPath,
        digest: content.digest,
      },
    });
  }
}
