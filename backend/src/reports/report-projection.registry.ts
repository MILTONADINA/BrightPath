import type { PrismaService } from '../prisma/prisma.service';
import type {
  ProjectionSourceRow,
  ResourceAuthority,
} from './network-projection.helper';

/**
 * Feature 37 FR-011 / FR-012: the closed registry of report projections served
 * by GET /reports/:projection. Each entry names its capability, the resource
 * authority without which only the minimum aggregate is returned, and a source
 * reader that MUST predicate tenant_id and the leaf organization ids it is
 * given inside the query (service_role bypasses RLS).
 *
 * Report content definitions (academic, attendance, finance, lecturer
 * workload) belong to their owning features (spec Out of Scope; O-37 open
 * question 3). Until such a feature registers a definition here AND a
 * report_projection_versions row exists for it, the registry is empty and
 * every projection answers 404 without revealing whether it exists.
 */
export interface ReportSourceQuery {
  tenantId: string;
  organizationIds: string[];
  /** Rows to read (page size + 1). */
  take: number;
  /** Keyset seek id (first unreturned row), or null. */
  seekId: string | null;
  /** Upper bound of the cohort (as-of), applied inside the query. */
  asOf: Date;
}

export interface ReportProjectionDefinition {
  name: string;
  /** Capability id, e.g. report.view.<projection>; independent of role labels. */
  capability: string;
  /** Resource authority needed for rows; null = aggregate-only projection. */
  requiredAuthority: ResourceAuthority | null;
  readSource(
    prisma: PrismaService,
    query: ReportSourceQuery,
  ): Promise<ProjectionSourceRow[]>;
  /**
   * FR-012 minimum aggregate: per-school row counts over the FULL authorized
   * cohort at as-of, computed in the database (groupBy/count) with the same
   * tenant and leaf predicates. Without it, a caller lacking the resource
   * authority gets 404 rather than a page count dressed as an aggregate.
   */
  aggregateSource?(
    prisma: PrismaService,
    query: Omit<ReportSourceQuery, 'take' | 'seekId'>,
  ): Promise<{ organization_id: string; row_count: number }[]>;
}

const REGISTRY = new Map<string, ReportProjectionDefinition>();

export function registerReportProjection(
  definition: ReportProjectionDefinition,
): void {
  if (REGISTRY.has(definition.name)) {
    throw new Error(`Report projection already registered: ${definition.name}`);
  }
  REGISTRY.set(definition.name, definition);
}

export function findReportProjection(
  name: string,
): ReportProjectionDefinition | null {
  return REGISTRY.get(name) ?? null;
}

/** Test seam: the registry is process-global. */
export function clearReportProjectionsForTest(): void {
  REGISTRY.clear();
}
