import { isIP } from 'net';
import {
  auditChainScope,
  changesDigest,
  type AuditFactClass,
  type AuditFactHashInput,
  type ChainedAuditFact,
} from './graph-security-audit-chain-core.helper';

/**
 * FR-003 redaction policy (AUDIT-REDACTION-2026-11-10.v1).
 *
 * - IP: minimized to its network prefix (IPv4 /24, IPv6 /48); never the host.
 * - User agent: reduced to a coarse class; the raw string never leaves.
 * - `changes`: replaced by a digest bound to the fact id; never exported.
 * - `error_message`, credentials and tokens are not part of any fact.
 * The minimization is keyless on purpose: a keyed pseudonym would need key
 * custody that feature 80 owns (open question recorded with the feature).
 */

export interface RawAuditFactRow {
  id: string;
  tenant_id: string | null;
  school_id: string | null;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  status: string;
  fact_class: string | null;
  catalogue_operation_id: string | null;
  intent_id: string | null;
  outcome_version: number | null;
  correction_of: string | null;
  changes: unknown;
  ip_address: string | null;
  user_agent: string | null;
  ip_pseudonym?: string | null;
  ua_class?: string | null;
  created_at: Date | string;
}

export function minimizeIpAddress(
  ip: string | null | undefined,
): string | null {
  if (!ip) return null;
  const bare = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  const family = isIP(bare);
  if (family === 4) {
    const parts = bare.split('.');
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  if (family === 6) {
    const expanded = expandIpv6(bare);
    return `${expanded.slice(0, 3).join(':')}::/48`;
  }
  return null;
}

function expandIpv6(ip: string): string[] {
  const [head, tail = ''] = ip.split('::');
  const headParts = head ? head.split(':') : [];
  const tailParts = tail ? tail.split(':') : [];
  const missing = 8 - headParts.length - tailParts.length;
  const middle = ip.includes('::')
    ? Array<string>(Math.max(missing, 0)).fill('0')
    : [];
  return [...headParts, ...middle, ...tailParts].map((p) =>
    (p || '0').toLowerCase().replace(/^0+(?=.)/, ''),
  );
}

export function classifyUserAgent(
  ua: string | null | undefined,
): string | null {
  if (!ua) return null;
  const v = ua.toLowerCase();
  if (/bot|crawler|spider|curl|wget|python-requests|postman/.test(v))
    return 'AUTOMATED';
  if (/dart|okhttp|cfnetwork/.test(v)) return 'NATIVE_APP';
  if (/android|iphone|ipad|mobile/.test(v)) return 'MOBILE_BROWSER';
  if (/mozilla|chrome|safari|firefox|edge/.test(v)) return 'DESKTOP_BROWSER';
  return 'OTHER';
}

function toIso(value: Date | string): string {
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

function normalizedFactClass(value: string | null): AuditFactClass {
  return value === 'AUTHORITATIVE' ? 'AUTHORITATIVE' : 'CLIENT_TELEMETRY';
}

/** The minimized hash input for a stored row at a given chain position. */
export function auditFactHashInput(
  row: RawAuditFactRow,
  sequence: number,
): AuditFactHashInput {
  return {
    id: row.id,
    chain_scope: auditChainScope(row.tenant_id),
    sequence,
    tenant_id: row.tenant_id,
    school_id: row.school_id,
    user_id: row.user_id,
    action: row.action,
    resource_type: row.resource_type,
    resource_id: row.resource_id,
    status: row.status,
    fact_class: normalizedFactClass(row.fact_class),
    catalogue_operation_id: row.catalogue_operation_id,
    intent_id: row.intent_id,
    outcome_version: row.outcome_version,
    correction_of: row.correction_of,
    ip_pseudonym: row.ip_pseudonym ?? minimizeIpAddress(row.ip_address),
    ua_class: row.ua_class ?? classifyUserAgent(row.user_agent),
    changes_digest: changesDigest(row.id, row.changes),
    created_at: toIso(row.created_at),
  };
}

/**
 * Export projection of a chained fact: exactly the hash input plus its links,
 * so the artifact verifies on its own while carrying no raw IP, user agent or
 * payload (FR-003, FR-006).
 */
export function redactAuditFactForExport(
  row: RawAuditFactRow & {
    sequence: number;
    prev_hash: string;
    event_hash: string;
  },
): ChainedAuditFact {
  return {
    ...auditFactHashInput(row, row.sequence),
    prev_hash: row.prev_hash,
    event_hash: row.event_hash,
  };
}
