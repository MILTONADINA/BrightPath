/**
 * FR-005 / US-74.2: evaluate an inbound authoritative result (exam result,
 * identity result, external ledger entry) BEFORE anything is posted. Verdicts
 * come from the pure policy helper (resolveAuthoritativeIdentity); this file
 * only reads tenant- and school-scoped mapping facts and shapes the refusal.
 *
 * Release 1 admits no import connection (O-74-3: no regulator or accounting
 * connection), so every import is refused: a name/text-keyed or ambiguous
 * record with AMBIGUOUS_IDENTITY, an unmapped identifier with
 * IDENTITY_MAPPING_REQUIRED, and even an exact verified match with
 * INTEGRATION_CANDIDATE_NOT_ADMITTED. Nothing is persisted as authoritative
 * and no ledger entry is ever auto-posted.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  IdentifierMappingFact,
  resolveAuthoritativeIdentity,
} from '../common/graph-provider-data-exchange-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDataExchangeImportDto } from './dto/provider-data-exchange-import.dto';
import {
  canonicalJson,
  sha256Hex,
  toMappingFact,
} from './provider-data-exchange.helper';
import { scalarText } from '../common/scalar-text.helper';

/** Import connections admitted for authoritative results. O-74-3: none in release 1. */
export const PROVIDER_DATA_EXCHANGE_IMPORT_CONNECTIONS: readonly string[] = [];

/** Bounded mapping read; reaching it fails closed (every identifier is treated as ambiguous). */
export const IMPORT_MAPPING_READ_CEILING = 1000;

export const IMPORT_REFUSED_ACTION = 'exchange.import.refused';
export const IMPORT_RESOURCE_TYPE = 'exchange_import';

export interface ImportCorrection {
  /** Position of the record in the request; never its content. */
  index: number;
  field: string;
  reason: string;
  code: ErrorCode;
}

export interface ImportEvaluation {
  code: ErrorCode;
  message: string;
  corrections: ImportCorrection[];
  ambiguous: number;
  unmapped: number;
  exact: number;
}

/** Request identity for intent replay: a digest, never the payload itself. */
export function importDigest(dto: ProviderDataExchangeImportDto): string {
  return sha256Hex(
    canonicalJson({
      connection: dto.connection,
      kind: dto.kind,
      records: dto.records,
    }),
  );
}

const covers = (m: IdentifierMappingFact, day: string): boolean =>
  day >= m.effectiveFrom && (m.effectiveTo === null || day <= m.effectiveTo);

async function loadMappings(
  prisma: PrismaService,
  scope: { tenantId: string; organizationId: string },
  dto: ProviderDataExchangeImportDto,
): Promise<{ mappings: IdentifierMappingFact[]; overflow: boolean }> {
  const externalIds = [
    ...new Set(
      dto.records
        .filter((r) => r.match_basis === 'verified_identifier' && r.external_id)
        .map((r) => r.external_id as string),
    ),
  ];
  if (externalIds.length === 0) return { mappings: [], overflow: false };
  const rows = await prisma.identifier_mappings.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      connection: dto.connection,
      external_id: { in: externalIds },
    },
    select: {
      internal_id: true,
      external_id: true,
      connection: true,
      effective_from: true,
      effective_to: true,
      provenance: true,
    },
    orderBy: { id: 'asc' },
    take: IMPORT_MAPPING_READ_CEILING,
  });
  return {
    mappings: rows.map(toMappingFact),
    overflow: rows.length >= IMPORT_MAPPING_READ_CEILING,
  };
}

/**
 * Per-record identity verdicts, then the whole-import refusal. A name or a
 * text reference never selects a learner: US-74.2 answers a name-keyed file
 * with AMBIGUOUS_IDENTITY, and the learner table is never searched by name.
 */
export async function evaluateImport(
  prisma: PrismaService,
  scope: { tenantId: string; organizationId: string },
  dto: ProviderDataExchangeImportDto,
): Promise<ImportEvaluation> {
  const { mappings, overflow } = await loadMappings(prisma, scope, dto);
  const corrections: ImportCorrection[] = [];
  let ambiguous = 0;
  let unmapped = 0;
  let exact = 0;
  dto.records.forEach((record, index) => {
    if (record.match_basis !== 'verified_identifier') {
      ambiguous += 1;
      corrections.push({
        index,
        field: 'match_basis',
        reason: `${record.match_basis}_never_selects`,
        code: ErrorCode.AMBIGUOUS_IDENTITY,
      });
      return;
    }
    if (!record.external_id) {
      unmapped += 1;
      corrections.push({
        index,
        field: 'external_id',
        reason: 'missing',
        code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
      });
      return;
    }
    const day = record.record_date.slice(0, 10);
    const verdict = overflow
      ? null
      : resolveAuthoritativeIdentity({
          connection: dto.connection,
          basis: 'verified_identifier',
          externalId: record.external_id,
          mappings: mappings.filter((m) => covers(m, day)),
        });
    if (
      verdict === null ||
      (!verdict.allowed && verdict.code === ErrorCode.AMBIGUOUS_IDENTITY)
    ) {
      ambiguous += 1;
      corrections.push({
        index,
        field: 'external_identifier',
        reason: 'maps_to_several_learners',
        code: ErrorCode.AMBIGUOUS_IDENTITY,
      });
    } else if (!verdict.allowed) {
      unmapped += 1;
      corrections.push({
        index,
        field: 'external_identifier',
        reason: 'no_verified_mapping_on_record_date',
        code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
      });
    } else {
      exact += 1;
      corrections.push({
        index,
        field: 'connection',
        reason:
          dto.kind === 'ledger_entry'
            ? 'ledger_entry_never_auto_posted'
            : 'import_connection_not_admitted',
        code: ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED,
      });
    }
  });
  const base = { corrections, ambiguous, unmapped, exact };
  if (ambiguous > 0) {
    return {
      ...base,
      code: ErrorCode.AMBIGUOUS_IDENTITY,
      message:
        'We could not match these records to official identifiers. A name or text reference never selects a learner.',
    };
  }
  if (unmapped > 0) {
    return {
      ...base,
      code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
      message:
        'These records need a verified identifier mapping effective on the record date.',
    };
  }
  return {
    ...base,
    code: ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED,
    message: PROVIDER_DATA_EXCHANGE_IMPORT_CONNECTIONS.includes(dto.connection)
      ? 'No import posting path is approved; nothing was posted.'
      : 'No approved import connection exists (O-74-3); nothing was posted.',
  };
}

/** The typed refusal; `persisted` is always false because nothing is stored as authoritative. */
export function importRefusal(
  dto: Pick<ProviderDataExchangeImportDto, 'intent_id' | 'kind'>,
  code: ErrorCode,
  message: string,
  corrections: ImportCorrection[],
): DomainException {
  return new DomainException(code, message, {
    intent_id: dto.intent_id,
    kind: dto.kind,
    persisted: false,
    corrections,
  });
}

/** Rebuilds the original refusal from its payload-free audit fact (intent replay). */
export function refusalFromAuditFacts(
  dto: Pick<ProviderDataExchangeImportDto, 'intent_id' | 'kind'>,
  facts: Record<string, unknown>,
): DomainException {
  const code = Object.values(ErrorCode).includes(facts.code as ErrorCode)
    ? (facts.code as ErrorCode)
    : ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED;
  let corrections: ImportCorrection[] = [];
  try {
    const parsed: unknown = JSON.parse(scalarText(facts.corrections, '[]'));
    if (Array.isArray(parsed)) corrections = parsed as ImportCorrection[];
  } catch {
    corrections = [];
  }
  return importRefusal(
    dto,
    code,
    'This import intent was already refused; nothing was posted.',
    corrections,
  );
}
