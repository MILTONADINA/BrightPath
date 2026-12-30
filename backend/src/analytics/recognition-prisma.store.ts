import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  RecognitionAwardRow,
  RecognitionDefinitionRow,
  RecognitionScope,
  RecognitionStore,
} from './lms-analytics-recognition.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/** Audience permitted for every recognition award version (FR-008 / FR-009). */
export const RECOGNITION_AUDIENCE = 'learner_and_authorised_staff';

type AwardRecord = {
  id: string;
  tenant_id: string;
  organization_id: string;
  definition_id: string;
  student_id: string;
  version_no: number;
  supersedes_id: string | null;
  intent_id: string;
  state: string;
  created_by: string;
};

function toAwardRow(record: AwardRecord): RecognitionAwardRow {
  return {
    id: record.id,
    tenantId: record.tenant_id,
    organizationId: record.organization_id,
    definitionId: record.definition_id,
    studentId: record.student_id,
    versionNo: record.version_no,
    supersedesId: record.supersedes_id,
    intentId: record.intent_id,
    state: record.state === 'CORRECTED' ? 'CORRECTED' : 'PUBLISHED',
    createdBy: record.created_by,
  };
}

/**
 * Prisma persistence for the recognition port. Every read and write predicates
 * tenant_id and organization_id (service_role bypasses RLS). Awards and their
 * audience history are written in one transaction; the audit row is written in
 * the same transaction.
 */
@Injectable()
export class RecognitionPrismaStore implements RecognitionStore {
  constructor(private readonly prisma: PrismaService) {}

  async findDefinition(
    scope: RecognitionScope,
    definitionId: string,
  ): Promise<RecognitionDefinitionRow | null> {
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
      altText: row.alt_text,
      consentRef: row.consent_ref,
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      criteriaKind: row.criteria_kind,
    };
  }

  async findAwardByIntent(
    scope: RecognitionScope,
    intentId: string,
  ): Promise<RecognitionAwardRow | null> {
    const row = await this.prisma.recognition_awards.findFirst({
      where: {
        intent_id: intentId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    return row ? toAwardRow(row) : null;
  }

  async findAward(
    scope: RecognitionScope,
    awardId: string,
  ): Promise<RecognitionAwardRow | null> {
    const row = await this.prisma.recognition_awards.findFirst({
      where: {
        id: awardId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    return row ? toAwardRow(row) : null;
  }

  async findLatestAward(
    scope: RecognitionScope,
    studentId: string,
    definitionId: string,
  ): Promise<RecognitionAwardRow | null> {
    const row = await this.prisma.recognition_awards.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        student_id: studentId,
        definition_id: definitionId,
      },
      orderBy: { version_no: 'desc' },
    });
    return row ? toAwardRow(row) : null;
  }

  /**
   * No consent source is modelled yet, so consent is never reported as
   * current. Publication is therefore denied (CONSENT_STALE) until a consent
   * source exists; this fails closed rather than trusting a flag.
   */
  isConsentCurrent(): Promise<boolean> {
    return Promise.resolve(false);
  }

  async insertAwardVersion(
    scope: RecognitionScope,
    row: RecognitionAwardRow,
    permittedFrom: Date,
    auditReason: string,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.recognition_awards.create({
          data: {
            id: row.id,
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            definition_id: row.definitionId,
            student_id: row.studentId,
            version_no: row.versionNo,
            supersedes_id: row.supersedesId,
            intent_id: row.intentId,
            state: row.state,
            created_by: row.createdBy,
          },
        });
        await tx.recognition_audience_history.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            award_id: row.id,
            audience: RECOGNITION_AUDIENCE,
            permitted_from: permittedFrom,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: scope.tenantId,
            user_id: row.createdBy,
            school_id: scope.organizationId,
            action: 'recognition.award.version',
            resource_type: 'recognition_award',
            resource_id: row.id,
            changes: {
              version_no: row.versionNo,
              state: row.state,
              reason: auditReason,
            },
            status: 'success',
          },
        });
      });
    } catch (error) {
      if (isUniqueViolation(error, 'recognition_awards_intent_key')) {
        throw new Error('INTENT_ALREADY_RECORDED');
      }
      throw error;
    }
  }
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  const e = error as { code?: unknown; meta?: { target?: unknown } } | null;
  if (!e || e.code !== 'P2002') return false;
  const target = e.meta?.target;
  return typeof target === 'string'
    ? target.includes(constraint) || target.includes('intent')
    : Array.isArray(target)
      ? target.join(',').includes('intent')
      : false;
}
