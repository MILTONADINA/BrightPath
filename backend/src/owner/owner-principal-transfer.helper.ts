import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PRINCIPAL_TRANSFER_REQUESTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

/**
 * Read-side helper for owner principal-transfer requests, factored out of
 * OwnerBillingService to keep it under the 200-line god-file limit. The list is
 * always tenant-scoped from the caller's JWT (never a request body) and resolves
 * the from/to principal user ids to their profile name + email for display.
 */

/** Display shape returned to the owner portal for one transfer request. */
export interface OwnerTransferRequestView {
  id: string;
  status: string;
  reason: string | null;
  effective_date: string | null;
  created_at: string | null;
  from_principal: { id: string; full_name: string; email: string } | null;
  to_principal: { id: string; full_name: string; email: string } | null;
}

/**
 * List the caller tenant's principal-transfer requests, newest first, with the
 * from/to principals resolved to profile name + email. profiles.id === the
 * auth_users id stored on the request, so we batch-load the referenced profiles
 * (tenant-scoped) and map them in. Cross-tenant requests are unreachable because
 * the where-clause pins tenant_id.
 */
export async function listOwnerTransferRequests(
  prisma: PrismaService,
  tenantId: string,
): Promise<OwnerTransferRequestView[]> {
  if (!tenantId) throw new ForbiddenException('Tenant context required');

  const rows = await prisma.principal_transfer_requests.findMany({
    where: { tenant_id: tenantId },
    omit: PRINCIPAL_TRANSFER_REQUESTS_UNAPPLIED_OMIT,
    orderBy: { created_at: 'desc' },
    take: 100,
  });

  const principalIds = Array.from(
    new Set(rows.flatMap((r) => [r.from_principal_id, r.to_principal_id])),
  );

  const profiles = principalIds.length
    ? await prisma.profiles.findMany({
        where: { id: { in: principalIds }, tenant_id: tenantId },
        select: { id: true, full_name: true, email: true },
        take: 1000,
      })
    : [];
  const byId = new Map(profiles.map((p) => [p.id, p]));

  const view = (id: string | null) => {
    if (!id) return null;
    const p = byId.get(id);
    return {
      id,
      full_name: p?.full_name ?? '',
      email: p?.email ?? '',
    };
  };

  return rows.map((r) => ({
    id: r.id,
    status: r.status ?? 'pending',
    reason: r.reason ?? null,
    effective_date: r.effective_date
      ? r.effective_date.toISOString().slice(0, 10)
      : null,
    created_at: r.created_at ? r.created_at.toISOString() : null,
    from_principal: view(r.from_principal_id),
    to_principal: view(r.to_principal_id),
  }));
}
