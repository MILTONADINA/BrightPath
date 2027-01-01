import { PrismaService } from '../prisma/prisma.service';
import type {
  ExternalRegistryEntry,
  LmsContentPolicy,
} from './lms-content.helper';
import {
  enabledLmsCapabilities,
  type LmsCapability,
} from '../common/capabilities/lms-content.capabilities';

/** Most registry entries one school may approve; the read is bounded by this. */
const REGISTRY_READ_LIMIT = 500;

/**
 * The school's latest signed content policy, or null when none exists. There is
 * no default: a null policy refuses the operation (LB-07, O-66-1).
 */
export async function loadLmsContentPolicy(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<(LmsContentPolicy & { id: string }) | null> {
  const row = await prisma.lms_content_policies.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { version_no: 'desc' },
  });
  if (!row) return null;
  return {
    id: row.id,
    categories: row.categories,
    locales: row.locales,
    description_min_chars: row.description_min_chars,
    description_max_chars: row.description_max_chars,
    review_separation_required: row.review_separation_required,
  };
}

/**
 * FR-009.d: once a school has an approved registry version, only the newest one
 * counts: withdrawn or out of its window means no destination, never an older
 * list. Null while the school has published none.
 */
async function governedRegistry(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<ExternalRegistryEntry[] | null> {
  const scope = { tenant_id: tenantId, organization_id: organizationId };
  const head = await prisma.lms_governance_versions.findFirst({
    where: { ...scope, family: 'lms_external_resource_registry' },
    orderBy: { version_no: 'desc' },
  });
  if (!head) return null;
  const now = new Date();
  if (
    head.state !== 'published' ||
    !(head.effective_from <= now && now < head.effective_to)
  )
    return [];
  const rows = await prisma.lms_governance_resource_entries.findMany({
    where: { ...scope, version_id: head.id },
    orderBy: { position: 'asc' },
    take: REGISTRY_READ_LIMIT,
  });
  return rows.map((row) => ({
    host: row.host,
    allow_subdomains: row.allow_subdomains,
    path_prefix: row.path_prefix,
    redirect_policy: row.redirect_policy,
    tracking_params_allowed: row.tracking_params_allowed,
    age_safety_status: row.age_safety_status,
    accessibility_status: row.accessibility_status,
    link_status: row.link_status,
    alternative_url: row.alternative_url,
  }));
}

/** The school's approved external destinations (empty = every link refused). */
export async function loadExternalRegistry(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<ExternalRegistryEntry[]> {
  const governed = await governedRegistry(prisma, tenantId, organizationId);
  if (governed) return governed;
  const rows = await prisma.lms_external_resource_registry.findMany({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { id: 'asc' },
    take: REGISTRY_READ_LIMIT,
  });
  return rows.map((row) => ({
    host: row.host,
    allow_subdomains: row.allow_subdomains,
    path_prefix: row.path_prefix,
    redirect_policy: row.redirect_policy,
    tracking_params_allowed: row.tracking_params_allowed,
    age_safety_status: row.age_safety_status,
    accessibility_status: row.accessibility_status,
    link_status: row.link_status,
    alternative_url: row.alternative_url,
  }));
}

/** Capabilities the release-profile projection enables for one school (no row = none). */
export async function loadEnabledLmsCapabilities(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string | null,
): Promise<LmsCapability[]> {
  const rows = await prisma.lms_capability_profile.findMany({
    where: {
      tenant_id: tenantId,
      enabled: true,
      ...(organizationId ? { organization_id: organizationId } : {}),
    },
    select: { capability: true, enabled: true, outcome_id: true },
    take: 600,
  });
  return enabledLmsCapabilities(rows);
}
