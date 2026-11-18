/**
 * Feature 74 (BPB-PROVIDER-DATA-EXCHANGE) persistence helpers shared by the
 * exchange, receipt, recipient and export-snapshot services. Verdicts come
 * from the pure policy helper; this file only maps rows to facts, binds
 * intents to request digests and writes payload-free audit facts.
 */
import { createHash } from 'crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  ExchangeConnectionFact,
  ExchangeConnectionKind,
  ExchangeSchemaVersionFact,
  IdentifierMappingFact,
} from '../common/graph-provider-data-exchange-policy-helper';

/** Bounded reads: every list this feature serves pages at 100 or fewer. */
export const PROVIDER_DATA_EXCHANGE_PAGE = 100;

/**
 * BP-EXPORT-001 export policy. The purpose -> column allowlists and the
 * snapshot expiry are OWNER-EXPORT-001 / LB-08 decisions that are not made
 * (release 1 decision: no exports), so every allowlist is empty and the expiry
 * is null: every snapshot request is refused, never defaulted.
 */
export const PROVIDER_DATA_EXCHANGE_EXPORT_POLICY: {
  allowlistByDataset: Readonly<
    Record<'students' | 'staff', Readonly<Record<string, readonly string[]>>>
  >;
  snapshotTtlMs: number | null;
} = {
  allowlistByDataset: { students: {}, staff: {} },
  snapshotTtlMs: null,
};

/** @db.Date -> ISO calendar day (UTC components are the stored day). */
export function isoDay(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export function toConnectionFact(row: {
  connection: string;
  kind: string;
  evidence: Prisma.JsonValue;
}): ExchangeConnectionFact {
  const evidence =
    row.evidence &&
    typeof row.evidence === 'object' &&
    !Array.isArray(row.evidence)
      ? (row.evidence as Record<string, string>)
      : {};
  return {
    connection: row.connection,
    kind: row.kind as ExchangeConnectionKind,
    evidence,
  };
}

export function toSchemaFact(row: {
  connection: string;
  version: string;
  effective_from: Date;
  effective_to: Date | null;
  status: string;
}): ExchangeSchemaVersionFact {
  return {
    connection: row.connection,
    version: row.version,
    effectiveFrom: isoDay(row.effective_from)!,
    effectiveTo: isoDay(row.effective_to),
    status: row.status as ExchangeSchemaVersionFact['status'],
  };
}

export function toMappingFact(row: {
  internal_id: string;
  external_id: string;
  connection: string;
  effective_from: Date;
  effective_to: Date | null;
  provenance: string;
}): IdentifierMappingFact {
  return {
    internalId: row.internal_id,
    externalId: row.external_id,
    connection: row.connection,
    effectiveFrom: isoDay(row.effective_from)!,
    effectiveTo: isoDay(row.effective_to),
    provenance: row.provenance,
  };
}

/** Key-sorted JSON so a digest does not depend on property order. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(',')}}`;
}

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/** Recipient addresses are matched and stored only as a normalized hash. */
export function recipientAddressHash(address: string): string {
  return sha256Hex(address.trim().toLowerCase());
}

/** A reused intent_id with different content is the shared idempotency conflict. */
export function assertSameIntent(stored: string, presented: string): void {
  if (stored !== presented) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent_id is already bound to different request content.',
    });
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export interface ExchangeAuditFact {
  tenantId: string;
  /** null only when the refusal precedes school resolution (legacy export guard). */
  organizationId: string | null;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: 'success' | 'denied';
  /** Identifiers and codes only: never a payload, address or record value. */
  facts: Record<string, string | number | boolean | null>;
}

type AuditWriter = {
  audit_logs: {
    create: (args: Prisma.audit_logsCreateArgs) => Promise<unknown>;
  };
};

/** Payload-free audit fact (spec "Audit events"); call inside the effect's transaction. */
export async function writeExchangeAudit(
  db: AuditWriter,
  fact: ExchangeAuditFact,
): Promise<void> {
  await db.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      school_id: fact.organizationId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      status: fact.outcome,
      changes: fact.facts,
    },
  });
}

export interface ExchangeCorrection {
  field: string;
  reason: string;
  schemaVersion?: string;
  internalId?: string;
  code?: string;
}

/** The typed refusal a client switches on; a refusal is never a success receipt. */
export function exchangeRefusal(
  code: ErrorCode,
  message: string,
  submissionId: string | null,
  corrections: ExchangeCorrection[],
): DomainException {
  return new DomainException(code, message, {
    submission_id: submissionId,
    corrections,
  });
}
