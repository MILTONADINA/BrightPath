import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  resolveTransferablePrincipalAssignment,
  transferResolvedPrincipalAssignment,
  type TransferablePrincipalAssignment,
} from '../auth/principal-transfer-role.helper';

type TransferClient = Pick<
  Prisma.TransactionClient,
  '$queryRaw' | 'user_roles'
> & {
  $transaction: <T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ) => Promise<T>;
};

/**
 * INV-TIME-001 — the tenant's LOCAL calendar day, resolved per row from the
 * tenant's configured IANA zone.
 *
 * `effective_date` is `@db.Date` on `principal_transfer_requests` (schema.prisma
 * `model principal_transfer_requests`): a CALENDAR DAY chosen by a school, not
 * an instant. Comparing it to bare `CURRENT_DATE` answered "has that day
 * arrived for THIS school?" with the Postgres session day, which on Supabase is
 * UTC — so the handover fired on the UTC boundary rather than the school's:
 *   - Africa/Praia (UTC-1): a sweep at 23:30 local on the 31st saw CURRENT_DATE
 *     already the 1st and moved the school + role a full calendar day early.
 *   - Africa/Nairobi (UTC+3): an approval at 01:00 local ON the effective day
 *     still read `effective_date > CURRENT_DATE`, so the transfer was parked as
 *     `scheduled` and the incoming principal held no school for three hours of
 *     the day the transfer was meant to take effect.
 *
 * The zone is validated against `pg_timezone_names` inside the query: a bad or
 * missing `tenants.timezone` degrades to UTC instead of raising 22023 and
 * killing the whole cross-tenant sweep. The joined tenants row must be aliased
 * `tenant` wherever this fragment is embedded.
 */
const TENANT_TODAY = Prisma.sql`(CURRENT_TIMESTAMP AT TIME ZONE COALESCE(
      (SELECT zone.name FROM pg_timezone_names AS zone
        WHERE zone.name = tenant.timezone),
      'UTC'
    ))::date`;

export interface PrincipalTransferRow {
  id: string;
  tenant_id: string;
  from_principal_id: string;
  to_principal_id: string;
  reason: string;
  effective_date: Date;
}

async function updateSchoolAndRole(
  tx: Prisma.TransactionClient,
  request: PrincipalTransferRow,
  resolvedAssignment?: Awaited<
    ReturnType<typeof resolveTransferablePrincipalAssignment>
  >,
): Promise<void> {
  const assignment =
    resolvedAssignment ??
    (await resolveTransferablePrincipalAssignment(
      tx,
      request.tenant_id,
      request.from_principal_id,
    ));
  const schoolClaim = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.schools AS school
       SET principal_id = COALESCE(target_staff.profile_id, target_staff.user_id),
           updated_at = NOW()
      FROM public.staff AS source_staff,
           public.staff AS target_staff
     WHERE school.tenant_id = ${request.tenant_id}::uuid
       AND (${assignment.organization_id}::uuid IS NULL
            OR school.organization_id = ${assignment.organization_id}::uuid)
       AND source_staff.tenant_id = ${request.tenant_id}::uuid
       AND source_staff.user_id = ${request.from_principal_id}::uuid
       AND target_staff.tenant_id = ${request.tenant_id}::uuid
       AND target_staff.user_id = ${request.to_principal_id}::uuid
       AND source_staff.deleted_at IS NULL
       AND target_staff.deleted_at IS NULL
       AND school.principal_id = COALESCE(source_staff.profile_id, source_staff.user_id)
    RETURNING school.id
  `);
  if (schoolClaim.length !== 1) {
    throw new ConflictException('School principal assignment changed');
  }

  await transferResolvedPrincipalAssignment(
    tx,
    request.tenant_id,
    request.from_principal_id,
    request.to_principal_id,
    assignment,
  );
  const completed = await tx.principal_transfer_requests.updateMany({
    where: {
      id: request.id,
      tenant_id: request.tenant_id,
      status: 'activating',
    },
    data: { status: 'approved', updated_at: new Date() },
  });
  if (completed.count !== 1) {
    throw new ConflictException('Transfer activation was concurrently changed');
  }
}

export async function decidePrincipalTransfer(
  prisma: TransferClient,
  request: PrincipalTransferRow,
  reviewerId: string,
  approved: boolean,
  authorizedAssignment?: TransferablePrincipalAssignment,
): Promise<'approved' | 'scheduled' | 'rejected'> {
  const assignment = approved
    ? (authorizedAssignment ??
      (await resolveTransferablePrincipalAssignment(
        prisma,
        request.tenant_id,
        request.from_principal_id,
      )))
    : undefined;
  return prisma.$transaction(async (tx) => {
    if (!approved) {
      const rejected = await tx.principal_transfer_requests.updateMany({
        where: {
          id: request.id,
          tenant_id: request.tenant_id,
          from_principal_id: request.from_principal_id,
          status: 'pending',
        },
        data: {
          status: 'rejected',
          approved_by: reviewerId,
          approved_at: new Date(),
          updated_at: new Date(),
        },
      });
      if (rejected.count !== 1) {
        throw new ConflictException('Transfer request is no longer pending');
      }
      return 'rejected';
    }

    // INV-TIME-001: "is the effective day still in the future?" is a
    // TENANT-calendar question — see TENANT_TODAY. This one boolean decides
    // whether updateSchoolAndRole runs now or the request is parked.
    const [clock] = await tx.$queryRaw<Array<{ is_future: boolean }>>(
      Prisma.sql`
        SELECT request.effective_date > ${TENANT_TODAY} AS is_future
          FROM public.principal_transfer_requests AS request
          LEFT JOIN public.tenants AS tenant ON tenant.id = request.tenant_id
         WHERE request.id = ${request.id}::uuid
           AND request.tenant_id = ${request.tenant_id}::uuid
      `,
    );
    if (!clock) {
      throw new ConflictException('Transfer request is no longer available');
    }
    const isFuture = clock.is_future === true;
    const claimedStatus = isFuture ? 'scheduled' : 'activating';
    const claim = await tx.principal_transfer_requests.updateMany({
      where: {
        id: request.id,
        tenant_id: request.tenant_id,
        from_principal_id: request.from_principal_id,
        status: 'pending',
      },
      data: {
        status: claimedStatus,
        approved_by: reviewerId,
        approved_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (claim.count !== 1) {
      throw new ConflictException('Transfer request is no longer pending');
    }
    if (isFuture) return 'scheduled';

    await updateSchoolAndRole(tx, request, assignment);
    return 'approved';
  });
}

export async function activateDuePrincipalTransfers(
  prisma: TransferClient,
): Promise<number> {
  // INV-TIME-001: the sweep spans every tenant, so "due" must be decided
  // against EACH row's own tenant calendar day (TENANT_TODAY), never the shared
  // UTC session day.
  const due = await prisma.$queryRaw<PrincipalTransferRow[]>(Prisma.sql`
    SELECT request.id, request.tenant_id, request.from_principal_id, request.to_principal_id,
           request.reason, request.effective_date
      FROM public.principal_transfer_requests AS request
      LEFT JOIN public.tenants AS tenant ON tenant.id = request.tenant_id
     WHERE request.status = 'scheduled'
       AND request.effective_date <= ${TENANT_TODAY}
     ORDER BY request.effective_date ASC, request.id ASC
     LIMIT 100
  `);
  let activated = 0;
  let firstError: unknown;
  for (const request of due) {
    try {
      await prisma.$transaction(async (tx) => {
        const claim = await tx.principal_transfer_requests.updateMany({
          where: {
            id: request.id,
            tenant_id: request.tenant_id,
            status: 'scheduled',
          },
          data: { status: 'activating', updated_at: new Date() },
        });
        if (claim.count !== 1) return;
        await updateSchoolAndRole(tx, request);
        activated += 1;
      });
    } catch (error) {
      firstError ??= error;
    }
  }
  // firstError is `unknown` (a catch binding). Rethrowing a non-Error loses the
  // stack and Nest renders it as an opaque 500, so normalise it.
  if (firstError) {
    if (firstError instanceof Error) throw firstError;
    // Not an Error: JSON-ify rather than String(), which would surface an object
    // as the useless "[object Object]" and hide which transition actually failed.
    throw new Error(
      typeof firstError === 'string' ? firstError : JSON.stringify(firstError),
    );
  }
  return activated;
}
