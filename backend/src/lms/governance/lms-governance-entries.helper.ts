import type { Prisma, lms_governance_versions } from '@prisma/client';
import type { GovernanceVersion } from './lms-governance-store.port';

/** The most entries one version holds (the validation and database bound). */
export const MAX_GOVERNANCE_ENTRIES = 500;

type Entry = Record<string, unknown>;
type Client = Pick<
  Prisma.TransactionClient,
  | 'lms_governance_capability_entries'
  | 'lms_governance_resource_entries'
  | 'lms_governance_transfer_limit_entries'
>;
interface Scope {
  tenant_id: string;
  organization_id: string;
}
type Stored = Scope & {
  version_id: string;
  position: number;
  version_no: number;
  operation_id: string;
};

const optional = (value: unknown) => (value ?? null) as string | null;

/** The entries of validated values; a withdrawn version has none. */
export const entriesOf = (values: Prisma.InputJsonObject): Entry[] =>
  (values.entries ?? []) as Entry[];

/** Writes each validated entry to its family's table, in the source's order. */
export async function storeEntries(
  client: Client,
  version: lms_governance_versions,
  entries: Entry[],
): Promise<void> {
  if (!entries.length) return;
  const at = (position: number): Stored => ({
    tenant_id: version.tenant_id,
    organization_id: version.organization_id,
    version_id: version.id,
    position,
    version_no: version.version_no,
    operation_id: version.operation_id,
  });
  switch (version.family) {
    case 'lms_capability_profile':
      await client.lms_governance_capability_entries.createMany({
        data: entries.map((entry, position) => ({
          ...at(position),
          capability: entry.capability as string,
          outcome_id: entry.outcome_id as string,
          admitted_operation_id: entry.operation_id as string,
          guardian_reads_enabled: entry.guardian_reads_enabled as boolean,
          guardian_operation_id: optional(entry.guardian_operation_id),
        })),
      });
      return;
    case 'lms_external_resource_registry':
      await client.lms_governance_resource_entries.createMany({
        data: entries.map((entry, position) => ({
          ...at(position),
          host: entry.host as string,
          path_prefix: entry.path_prefix as string,
          allow_subdomains: entry.allow_subdomains as boolean,
          redirect_policy: entry.redirect_policy as string,
          tracking_params_allowed: entry.tracking_params_allowed as boolean,
          age_safety_status: entry.age_safety_status as string,
          accessibility_status: entry.accessibility_status as string,
          link_status: entry.link_status as string,
          link_checked_at: new Date(entry.link_checked_at as string),
          alternative_url: optional(entry.alternative_url),
        })),
      });
      return;
    default:
      await client.lms_governance_transfer_limit_entries.createMany({
        data: entries.map((entry, position) => ({
          ...at(position),
          category: entry.category as string,
          limit_bytes: BigInt(entry.limit_bytes as number),
          resumable_approved: entry.resumable_approved as boolean,
          evidence_ref: entry.evidence_ref as string,
          resumable_evidence_ref: optional(entry.resumable_evidence_ref),
        })),
      });
  }
}

/** One family's stored entries for the given versions, keyed by version id. */
async function read(
  client: Client,
  family: string,
  scope: Scope,
  ids: string[],
): Promise<{ version_id: string; entry: Entry }[]> {
  const where = { ...scope, version_id: { in: ids } };
  const orderBy = { position: 'asc' as const };
  const take = ids.length * MAX_GOVERNANCE_ENTRIES;
  if (family === 'lms_capability_profile')
    return (
      await client.lms_governance_capability_entries.findMany({
        where,
        orderBy,
        take,
      })
    ).map((row) => ({
      version_id: row.version_id,
      entry: {
        capability: row.capability,
        outcome_id: row.outcome_id,
        operation_id: row.admitted_operation_id,
        guardian_reads_enabled: row.guardian_reads_enabled,
        ...(row.guardian_operation_id === null
          ? {}
          : { guardian_operation_id: row.guardian_operation_id }),
      },
    }));
  if (family === 'lms_external_resource_registry')
    return (
      await client.lms_governance_resource_entries.findMany({
        where,
        orderBy,
        take,
      })
    ).map((row) => ({
      version_id: row.version_id,
      entry: {
        host: row.host,
        path_prefix: row.path_prefix,
        allow_subdomains: row.allow_subdomains,
        redirect_policy: row.redirect_policy,
        tracking_params_allowed: row.tracking_params_allowed,
        age_safety_status: row.age_safety_status,
        accessibility_status: row.accessibility_status,
        link_status: row.link_status,
        link_checked_at: row.link_checked_at.toISOString(),
        alternative_url: row.alternative_url,
      },
    }));
  return (
    await client.lms_governance_transfer_limit_entries.findMany({
      where,
      orderBy,
      take,
    })
  ).map((row) => ({
    version_id: row.version_id,
    entry: {
      category: row.category,
      limit_bytes: Number(row.limit_bytes),
      resumable_approved: row.resumable_approved,
      evidence_ref: row.evidence_ref,
      ...(row.resumable_evidence_ref === null
        ? {}
        : { resumable_evidence_ref: row.resumable_evidence_ref }),
    },
  }));
}

/**
 * Stored rows of ONE school and family as versions with their values: a
 * published version lists its entries, a withdrawn one has none.
 */
export async function withValues(
  client: Client,
  rows: lms_governance_versions[],
): Promise<GovernanceVersion[]> {
  const filled = rows.filter((row) => row.entry_count > 0);
  const entries = filled.length
    ? await read(
        client,
        filled[0].family,
        {
          tenant_id: filled[0].tenant_id,
          organization_id: filled[0].organization_id,
        },
        filled.map((row) => row.id),
      )
    : [];
  return rows.map(({ entry_count: _count, ...row }) => ({
    ...row,
    values:
      row.state === 'withdrawn'
        ? {}
        : {
            entries: entries
              .filter((item) => item.version_id === row.id)
              .map((item) => item.entry as Prisma.JsonObject),
          },
  }));
}

export async function withValuesOrNull(
  client: Client,
  row: lms_governance_versions | null,
): Promise<GovernanceVersion | null> {
  return row ? (await withValues(client, [row]))[0] : null;
}
