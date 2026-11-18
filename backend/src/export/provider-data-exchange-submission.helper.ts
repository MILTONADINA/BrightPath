/**
 * US-74.1 / FR-001 / FR-002 / FR-005: evaluate an exchange submission BEFORE
 * any transmission. Facts are read with explicit tenant and school predicates
 * (the catalogue tables are control-plane and carry neither); verdicts come
 * from the pure policy helper.
 */
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  admitExchangeConnection,
  checkSchemaCurrency,
  evaluateBatchMappings,
} from '../common/graph-provider-data-exchange-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDataExchangeSubmitDto } from './dto/provider-data-exchange.dto';
import {
  ExchangeCorrection,
  PROVIDER_DATA_EXCHANGE_PAGE,
  toConnectionFact,
  toMappingFact,
  toSchemaFact,
  writeExchangeAudit,
} from './provider-data-exchange.helper';
import {
  SUBMISSION_SELECT,
  SubmissionRow,
} from './provider-data-exchange-view.helper';

export interface SubmissionScope {
  tenantId: string;
  organizationId: string;
}

export interface SubmissionEvaluation {
  schemaVersionId: string | null;
  refusal: { code: ErrorCode; message: string } | null;
  acceptedCount: number;
  isPartial: boolean;
  corrections: ExchangeCorrection[];
}

function refused(
  code: ErrorCode,
  message: string,
  corrections: ExchangeCorrection[],
  schemaVersionId: string | null = null,
): SubmissionEvaluation {
  return {
    schemaVersionId,
    refusal: { code, message },
    acceptedCount: 0,
    isPartial: false,
    corrections,
  };
}

/**
 * @param submissionDay school-local calendar day of the submission (INV-TIME-001)
 */
export async function evaluateExchangeSubmission(
  prisma: PrismaService,
  scope: SubmissionScope,
  dto: ProviderDataExchangeSubmitDto,
  submissionDay: string,
): Promise<SubmissionEvaluation> {
  const connectionRow = await prisma.exchange_connections.findUnique({
    where: { connection: dto.connection },
    select: { connection: true, kind: true, evidence: true },
  });
  const admitted = admitExchangeConnection(
    connectionRow ? toConnectionFact(connectionRow) : null,
  );
  if (!admitted.allowed) {
    return refused(admitted.code, admitted.reason, [
      { field: 'connection', reason: 'not_admitted' },
    ]);
  }

  const schemaRow = await prisma.exchange_schema_versions.findUnique({
    where: {
      connection_version: {
        connection: dto.connection,
        version: dto.schema_version,
      },
    },
    select: {
      id: true,
      connection: true,
      version: true,
      effective_from: true,
      effective_to: true,
      status: true,
    },
  });
  const current = checkSchemaCurrency(
    schemaRow ? toSchemaFact(schemaRow) : null,
    { connection: dto.connection, version: dto.schema_version },
    submissionDay,
  );
  if (!current.allowed) {
    return refused(
      current.code,
      current.reason,
      current.correction ? [{ ...current.correction }] : [],
      schemaRow?.id ?? null,
    );
  }

  const internalIds = [...new Set(dto.records.map((r) => r.internal_id))];
  const mappingRows = await prisma.identifier_mappings.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      connection: dto.connection,
      internal_id: { in: internalIds },
    },
    select: {
      internal_id: true,
      external_id: true,
      connection: true,
      effective_from: true,
      effective_to: true,
      provenance: true,
    },
    orderBy: [{ internal_id: 'asc' }, { effective_from: 'asc' }],
    // Records are capped at 100; a few periods each is the realistic bound.
    take: PROVIDER_DATA_EXCHANGE_PAGE * 10,
  });
  const batch = evaluateBatchMappings(
    mappingRows.map(toMappingFact),
    dto.records.map((r) => ({
      internalId: r.internal_id,
      recordDate: r.record_date,
    })),
    dto.connection,
  );
  const corrections: ExchangeCorrection[] = batch.refused.map((r) => ({
    field: 'external_identifier',
    reason: 'mapping_not_effective',
    internalId: r.internalId,
    code: r.code,
  }));
  if (batch.accepted.length === 0) {
    const code = batch.refused.some(
      (r) => r.code === ErrorCode.AMBIGUOUS_IDENTITY,
    )
      ? ErrorCode.AMBIGUOUS_IDENTITY
      : ErrorCode.IDENTIFIER_MAPPING_NOT_EFFECTIVE;
    return refused(
      code,
      'No record has an identifier mapping effective on its date.',
      corrections,
      schemaRow!.id,
    );
  }
  return {
    schemaVersionId: schemaRow!.id,
    refusal: null,
    acceptedCount: batch.accepted.length,
    isPartial: batch.isPartial,
    corrections,
  };
}

/** Persists the evaluated submission and its payload-free audit fact in one transaction. */
export function persistExchangeSubmission(
  prisma: PrismaService,
  actor: { actorId: string; tenantId: string; organizationId: string },
  dto: ProviderDataExchangeSubmitDto,
  digest: string,
  verdict: SubmissionEvaluation,
): Promise<SubmissionRow> {
  const { actorId, tenantId, organizationId } = actor;
  return prisma.$transaction(async (tx) => {
    const created = await tx.exchange_submissions.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: dto.intent_id,
        connection: dto.connection,
        schema_version_id: verdict.schemaVersionId,
        requested_version: dto.schema_version,
        purpose: dto.purpose,
        status: verdict.refusal ? 'refused' : 'pending',
        refusal_code: verdict.refusal?.code ?? null,
        corrections: verdict.corrections as unknown as Prisma.InputJsonValue,
        record_count: dto.records.length,
        accepted_count: verdict.acceptedCount,
        is_partial: verdict.isPartial,
        payload_digest: digest,
        corrects_submission_id: dto.corrects_submission_id ?? null,
        submitted_by: actorId,
      },
      select: SUBMISSION_SELECT,
    });
    await writeExchangeAudit(tx, {
      tenantId,
      organizationId,
      actorId,
      action: verdict.refusal
        ? 'exchange.submission.refused'
        : 'exchange.submission.pending',
      resourceType: 'exchange_submission',
      resourceId: created.id,
      outcome: verdict.refusal ? 'denied' : 'success',
      facts: {
        connection: dto.connection,
        schema_version: dto.schema_version,
        purpose: dto.purpose,
        code: verdict.refusal?.code ?? null,
        record_count: dto.records.length,
        accepted_count: verdict.acceptedCount,
        is_partial: verdict.isPartial,
        corrects_submission_id: dto.corrects_submission_id ?? null,
      },
    });
    return created;
  });
}
