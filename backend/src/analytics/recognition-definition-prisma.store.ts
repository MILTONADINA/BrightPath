import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RecognitionScope } from './lms-analytics-recognition.helper';
import { RecognitionDefinitionDraft } from './recognition-definition.helper';
import {
  RecognitionDefinitionRecord,
  RecognitionDefinitionStore,
} from './recognition-definitions.service';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/**
 * Prisma persistence for recognition definitions (FR-008). Every read and write
 * predicates tenant_id and organization_id (service_role bypasses RLS). The
 * definition and its audit row are written in one transaction.
 */
@Injectable()
export class RecognitionDefinitionPrismaStore implements RecognitionDefinitionStore {
  constructor(private readonly prisma: PrismaService) {}

  async insertDefinition(
    scope: RecognitionScope,
    id: string,
    draft: RecognitionDefinitionDraft,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.recognition_definitions.create({
          data: {
            id,
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            code: draft.code,
            version_no: draft.versionNo,
            criteria: draft.criteria as Prisma.InputJsonValue,
            criteria_kind: draft.criteriaKind,
            audience: draft.audience,
            alt_text: draft.altText,
            correction_rule: draft.correctionRule,
            consent_ref: draft.consentRef,
            created_by: draft.createdBy,
            approved_by: null,
            approved_at: null,
            effective_from: draft.effectiveFrom,
            effective_to: draft.effectiveTo,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: scope.tenantId,
            user_id: draft.createdBy,
            school_id: scope.organizationId,
            action: 'recognition.definition.create',
            resource_type: 'recognition_definition',
            resource_id: id,
            changes: {
              version_no: draft.versionNo,
              criteria_kind: draft.criteriaKind,
            },
            status: 'success',
          },
        });
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'RECOGNITION.DEFINITION.CODE_IN_USE',
        });
      }
      throw error;
    }
  }

  async findDefinition(
    scope: RecognitionScope,
    definitionId: string,
  ): Promise<RecognitionDefinitionRecord | null> {
    const row = await this.prisma.recognition_definitions.findFirst({
      where: {
        id: definitionId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      createdBy: row.created_by,
      approvedBy: row.approved_by,
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      criteriaKind: row.criteria_kind,
      altText: row.alt_text,
      consentRef: row.consent_ref,
    };
  }

  /** Compare-and-set from unapproved: true only for the single row that changed. */
  async approveDefinition(
    scope: RecognitionScope,
    definitionId: string,
    approverId: string,
    now: Date,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.recognition_definitions.updateMany({
        where: {
          id: definitionId,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          approved_by: null,
        },
        data: { approved_by: approverId, approved_at: now },
      });
      if (updated.count !== 1) return false;
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: scope.tenantId,
          user_id: approverId,
          school_id: scope.organizationId,
          action: 'recognition.definition.approved',
          resource_type: 'recognition_definition',
          resource_id: definitionId,
          changes: {},
          status: 'success',
        },
      });
      return true;
    });
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}
