import type { Prisma, lms_governance_drafts } from '@prisma/client';

type Client = Pick<Prisma.TransactionClient, 'lms_governance_draft_entries'>;
type Entry = Record<string, unknown>;

const optional = <T>(value: unknown) => (value ?? null) as T | null;

/** Writes validated entries in the order the author gave them. */
export async function storeDraftEntries(
  client: Client,
  draft: lms_governance_drafts,
  entries: Entry[],
): Promise<void> {
  if (!entries.length) return;
  await client.lms_governance_draft_entries.createMany({
    data: entries.map((entry, position) => ({
      tenant_id: draft.tenant_id,
      organization_id: draft.organization_id,
      draft_id: draft.id,
      position,
      host: optional<string>(entry.host),
      path_prefix: optional<string>(entry.path_prefix),
      allow_subdomains: optional<boolean>(entry.allow_subdomains),
      redirect_policy: optional<string>(entry.redirect_policy),
      tracking_params_allowed: optional<boolean>(entry.tracking_params_allowed),
      age_safety_status: optional<string>(entry.age_safety_status),
      accessibility_status: optional<string>(entry.accessibility_status),
      link_status: optional<string>(entry.link_status),
      link_checked_at: entry.link_checked_at
        ? new Date(entry.link_checked_at as string)
        : null,
      alternative_url: optional<string>(entry.alternative_url),
      category: optional<string>(entry.category),
      limit_bytes:
        entry.limit_bytes === undefined
          ? null
          : BigInt(entry.limit_bytes as number),
      resumable_approved: optional<boolean>(entry.resumable_approved),
      evidence_ref: optional<string>(entry.evidence_ref),
      resumable_evidence_ref: optional<string>(entry.resumable_evidence_ref),
    })),
  });
}

function entryOf(
  row: Prisma.lms_governance_draft_entriesGetPayload<object>,
  family: string,
): Prisma.InputJsonObject {
  if (family === 'lms_external_resource_registry')
    return {
      host: row.host,
      path_prefix: row.path_prefix,
      allow_subdomains: row.allow_subdomains,
      redirect_policy: row.redirect_policy,
      tracking_params_allowed: row.tracking_params_allowed,
      age_safety_status: row.age_safety_status,
      accessibility_status: row.accessibility_status,
      link_status: row.link_status,
      link_checked_at: row.link_checked_at?.toISOString() ?? null,
      alternative_url: row.alternative_url,
    };
  return {
    category: row.category,
    limit_bytes: Number(row.limit_bytes),
    resumable_approved: row.resumable_approved,
    evidence_ref: row.evidence_ref,
    ...(row.resumable_evidence_ref === null
      ? {}
      : { resumable_evidence_ref: row.resumable_evidence_ref }),
  };
}

/** The stored draft as the governed values its publication would state. */
export async function draftValues(
  client: Client,
  draft: lms_governance_drafts,
): Promise<Prisma.InputJsonObject> {
  if (draft.target_state === 'withdrawn') return {};
  const rows = await client.lms_governance_draft_entries.findMany({
    where: {
      tenant_id: draft.tenant_id,
      organization_id: draft.organization_id,
      draft_id: draft.id,
    },
    orderBy: { position: 'asc' },
    take: 50,
  });
  return { entries: rows.map((row) => entryOf(row, draft.family)) };
}
