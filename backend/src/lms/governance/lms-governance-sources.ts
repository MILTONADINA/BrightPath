import type { Prisma } from '@prisma/client';
import { isLmsCapability } from '../../common/capabilities/lms-content.capabilities';
import type { GovernanceFamily } from './lms-governance.dto';

type Scope = { tenant_id: string; organization_id: string };
type Evidence = { id: string; version_no: number; operation_id: string };
function choice(row: Evidence, profile: string, label: string) {
  if (!profile.trim() || !row.operation_id.trim() || row.version_no < 1)
    return [];
  return [
    {
      id: row.id,
      version: row.version_no,
      profile,
      operation: row.operation_id,
      label: `${label} · ${profile} · v${row.version_no}`,
    },
  ];
}

/** Review only existing projections, never caller-supplied destinations or ceilings.
 * Cursor comes from the raw page even when every candidate was refused. */
export async function governanceSources(
  db: Prisma.TransactionClient,
  scope: Scope,
  family: GovernanceFamily,
  query: { id?: string; after?: string },
) {
  const where = { ...scope, id: query.after ? { gt: query.after } : query.id };
  const orderBy = { id: 'asc' } as const;
  const page = (rows: Evidence[]) =>
    rows.length > 50 ? rows[49].id : undefined;
  switch (family) {
    case 'lms_capability_profile': {
      const rows = await db.lms_capability_profile.findMany({
        where,
        orderBy,
        take: 51,
      });
      return {
        after: page(rows),
        items: rows
          .slice(0, 50)
          .flatMap((r) =>
            r.enabled &&
            isLmsCapability(r.capability) &&
            r.outcome_id.trim() &&
            !r.guardian_reads_enabled
              ? choice(
                  r,
                  r.release_profile_version,
                  `${r.capability} · ${r.outcome_id} · ${r.operation_id}`,
                )
              : [],
          ),
      };
    }
    case 'lms_external_resource_registry': {
      const rows = await db.lms_external_resource_registry.findMany({
        where,
        orderBy,
        take: 51,
      });
      return {
        after: page(rows),
        items: rows.slice(0, 50).flatMap((r) => {
          if (
            r.allow_subdomains ||
            r.tracking_params_allowed ||
            r.redirect_policy !== 'none' ||
            r.age_safety_status !== 'approved' ||
            r.accessibility_status !== 'approved' ||
            r.link_status !== 'available' ||
            !r.link_checked_at ||
            r.link_checked_at > new Date()
          )
            return [];
          const label = `https://${r.host}${r.path_prefix}`;
          try {
            const url = new URL(label);
            if (
              !r.path_prefix.startsWith('/') ||
              url.hostname !== r.host ||
              url.pathname !== r.path_prefix ||
              url.href !== label
            )
              return [];
          } catch {
            return [];
          }
          return choice(r, r.release_profile_version, label);
        }),
      };
    }
    case 'lms_transfer_limits': {
      const rows = await db.lms_transfer_limits.findMany({
        where,
        orderBy,
        take: 51,
      });
      return {
        after: page(rows),
        items: rows
          .slice(0, 50)
          .flatMap((r) =>
            !r.resumable_approved &&
            r.limit_bytes > 0 &&
            r.category.trim() &&
            r.evidence_ref.trim()
              ? choice(
                  r,
                  r.profile_id,
                  `${r.category} · ${r.limit_bytes.toString()} B · ${r.evidence_ref}`,
                )
              : [],
          ),
      };
    }
  }
}
