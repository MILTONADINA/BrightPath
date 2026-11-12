import {
  CONTROL_PLANE_AUDIT_RESOURCE_TYPES,
  searchTenantIsolationAudit,
  type AuditFact,
  type AuditSearchFilters,
} from '../tenant-isolation-audit';

/**
 * Feature 37 FR-002 (LB-06-F09): the platform audit-log screen reads the
 * scoped GET /audit/search, where a global platform_admin gets the closed
 * control-plane allowlist only and never a payload. It replaces the former
 * fetch-all walk over /platform/audit-logs/search.
 *
 * - One bounded LIVE_KEYSET page (100 rows); it is not a complete cohort, so
 *   the screen must not present it as one. Complete exports go through
 *   POST /audit/search/snapshots (audit-snapshot-export.ts).
 * - The free-text `search` filter has no equivalent on the scoped route and is
 *   dropped (open question s37). Payload, IP and user agent are always null.
 */
export interface ControlPlaneAuditLogFilters {
  action?: string;
  entity_type?: string;
  tenant_id?: string;
  user_id?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export interface ControlPlaneAuditLogEntry {
  id: string;
  tenant_id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  old_values: null;
  new_values: null;
  metadata: null;
  ip_address: null;
  user_agent: null;
  created_at: string;
}

function toIsoOrUndefined(value?: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function toEntry(fact: AuditFact): ControlPlaneAuditLogEntry {
  return {
    id: fact.id,
    tenant_id: fact.tenant_id,
    user_id: fact.user_id,
    action: fact.action,
    entity_type: fact.resource_type,
    entity_id: fact.resource_id,
    old_values: null,
    new_values: null,
    metadata: null,
    ip_address: null,
    user_agent: null,
    created_at: fact.created_at,
  };
}

export function toControlPlaneAuditFilters(filters: ControlPlaneAuditLogFilters): AuditSearchFilters {
  return {
    action: filters.action,
    entity_type: filters.entity_type,
    tenant_id: filters.tenant_id,
    actor_id: filters.user_id,
    created_from: toIsoOrUndefined(filters.dateFrom),
    created_to: toIsoOrUndefined(filters.dateTo),
  };
}

export async function fetchControlPlaneAuditPage(
  filters: ControlPlaneAuditLogFilters,
): Promise<ControlPlaneAuditLogEntry[]> {
  const page = await searchTenantIsolationAudit(toControlPlaneAuditFilters(filters), { limit: 100 });
  return page.data.map(toEntry);
}

/** The filter choices are the closed control-plane set, not a scan of every tenant's audit rows. */
export function controlPlaneAuditEntityTypes(): string[] {
  return [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES];
}
