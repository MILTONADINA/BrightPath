import type { Prisma } from '@prisma/client';
import { Logger } from '@nestjs/common';
import { DomainException, ErrorCode } from '../../common/errors';
import type { ActorRoleRow } from '../../common/organization-scope.helper';
import {
  DURABLE_PROCESS_AUDIT_CAPABILITIES as CAP,
  holdsDurableProcessAuditCapability,
} from '../../common/capabilities/durable-process-audit.capabilities';
import type { DurableProcessAuditEventsQueryDto } from './dto/durable-process-audit-query.dto';
import type { DurableProcessAuditFactDto } from './dto/durable-process-audit-response.dto';
import type { AuditFactRow } from './audit-fact.types';

/** Who is searching, resolved server-side from the JWT and role rows. */
export interface AuditEventsCaller {
  principalId: string;
  /** JWT tenant; null for a global platform operator. */
  tenantId: string | null;
  /** Global platform operator (platform_admin row with no organization, no JWT tenant). */
  operator: boolean;
  roleRows: readonly ActorRoleRow[];
  /** Schools the caller's route-authorizing rows grant authority in. */
  organizationIds: readonly string[];
}

/** The authoritative scope of one search: always one tenant, maybe one school. */
export interface AuditEventsScope {
  tenantId: string;
  /** Set for a school administrator; null means operator over the tenant. */
  organizationId: string | null;
  operator: boolean;
}

const logger = new Logger('AuditEventsScope');

function deny(message: string): DomainException {
  // A denial never echoes the requested tenant or school id.
  logger.warn(`Audit events search denied: ${message}`);
  return new DomainException(ErrorCode.AUDIT_CAPABILITY_DENIED, message);
}

/**
 * Resolve the scope before any audit read. Capability grants are
 * deny-by-default (OWNER-GRANT-001), so with the current empty grant table
 * every caller is denied; the scope logic below is what a grant unlocks.
 */
export function resolveAuditEventsScope(
  caller: AuditEventsCaller,
  query: DurableProcessAuditEventsQueryDto,
): AuditEventsScope {
  if (caller.operator) {
    if (
      !holdsDurableProcessAuditCapability(
        CAP.EVENTS_SEARCH_OPERATOR,
        caller.roleRows,
      )
    ) {
      throw deny('Operator audit search is not granted');
    }
    if (!query.tenant_id) {
      throw new DomainException(
        ErrorCode.AUDIT_SEARCH_SCOPE_REQUIRED,
        'tenant_id is required for an operator audit search',
      );
    }
    return {
      tenantId: query.tenant_id,
      organizationId: query.organization_id ?? null,
      operator: true,
    };
  }
  if (!caller.tenantId) throw deny('Tenant context is required');
  const held = caller.organizationIds;
  let organizationId: string;
  if (query.organization_id) {
    if (!held.includes(query.organization_id)) {
      throw deny('Your role is not scoped to that school');
    }
    organizationId = query.organization_id;
  } else if (held.length === 1) {
    organizationId = held[0];
  } else if (held.length === 0) {
    throw deny('No school-scoped role authorizes this audit search');
  } else {
    throw new DomainException(
      ErrorCode.AUDIT_SEARCH_SCOPE_REQUIRED,
      'organization_id is required when you hold roles in more than one school',
    );
  }
  if (
    !holdsDurableProcessAuditCapability(
      CAP.EVENTS_SEARCH_SCHOOL,
      caller.roleRows,
      organizationId,
    )
  ) {
    throw deny('School audit search is not granted');
  }
  return { tenantId: caller.tenantId, organizationId, operator: false };
}

export function encodeSequenceCursor(sequence: bigint): string {
  return Buffer.from(`s:${sequence.toString()}`).toString('base64url');
}

export function decodeSequenceCursor(cursor?: string): bigint | null {
  if (!cursor) return null;
  const text = Buffer.from(cursor, 'base64url').toString('utf8');
  const match = /^s:([1-9][0-9]{0,18})$/.exec(text);
  if (!match) {
    throw new DomainException(
      ErrorCode.AUDIT_SEARCH_CURSOR_INVALID,
      'Invalid pagination cursor',
    );
  }
  return BigInt(match[1]);
}

/**
 * The only isolation on this path (Prisma runs as service_role and bypasses
 * RLS): tenant always, school whenever the scope names one. A NULL-school
 * fact is never shown to a school administrator.
 */
export function buildAuditEventsWhere(
  scope: AuditEventsScope,
  query: DurableProcessAuditEventsQueryDto,
): Prisma.audit_factsWhereInput {
  const where: Prisma.audit_factsWhereInput = { tenant_id: scope.tenantId };
  if (scope.organizationId) where.organization_id = scope.organizationId;
  if (query.catalogue_operation_id) {
    where.catalogue_operation_id = query.catalogue_operation_id;
  }
  if (query.principal_id) where.principal_id = query.principal_id;
  if (query.from || query.to) {
    where.occurred_at = {
      ...(query.from ? { gte: new Date(query.from) } : {}),
      ...(query.to ? { lt: new Date(query.to) } : {}),
    };
  }
  const after = decodeSequenceCursor(query.cursor);
  if (after !== null) where.sequence = { lt: after };
  return where;
}

/** Metadata projection: hashes and nothing else beyond the DTO leave the server. */
export const AUDIT_EVENTS_SELECT = {
  audit_event_id: true,
  tenant_id: true,
  organization_id: true,
  sequence: true,
  fact_class: true,
  catalogue_operation_id: true,
  intent_id: true,
  outcome_version: true,
  principal_type: true,
  principal_id: true,
  decision: true,
  reason_category: true,
  purpose: true,
  policy_version: true,
  target_ref: true,
  corrects_id: true,
  occurred_at: true,
} satisfies Prisma.audit_factsSelect;

export type AuditEventsRow = Omit<AuditFactRow, 'prev_hash' | 'hash'>;

export function toAuditFactDto(
  row: AuditEventsRow,
): DurableProcessAuditFactDto {
  return {
    ...row,
    sequence: row.sequence.toString(),
    occurred_at: row.occurred_at.toISOString(),
  };
}
