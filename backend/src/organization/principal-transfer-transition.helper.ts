import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  resolveTransferablePrincipalAssignment,
  transferResolvedPrincipalAssignment,
} from '../auth/principal-transfer-role.helper';

type TransferClient = Pick<
  Prisma.TransactionClient,
  '$queryRaw' | 'user_roles'
> & {
  $transaction: <T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ) => Promise<T>;
};

export interface PrincipalTransferRow {
  id: string;
  tenant_id: string;
  school_id: string | null;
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
      FROM public.principal_transfer_requests AS request,
           public.staff AS source_staff,
           public.staff AS target_staff
     WHERE request.id = ${request.id}::uuid
       AND request.tenant_id = ${request.tenant_id}::uuid
       AND request.school_id = school.id
       AND school.tenant_id = request.tenant_id
       AND source_staff.tenant_id = request.tenant_id
       AND source_staff.user_id = request.from_principal_id
       AND target_staff.tenant_id = request.tenant_id
       AND target_staff.user_id = request.to_principal_id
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
): Promise<'approved' | 'scheduled' | 'rejected'> {
  const assignment = approved
    ? await resolveTransferablePrincipalAssignment(
        prisma,
        request.tenant_id,
        request.from_principal_id,
      )
    : undefined;
  return prisma.$transaction(async (tx) => {
    if (!approved) {
      const rejected = await tx.principal_transfer_requests.updateMany({
        where: {
          id: request.id,
          tenant_id: request.tenant_id,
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

    const [clock] = await tx.$queryRaw<Array<{ is_future: boolean }>>(
      Prisma.sql`
        SELECT effective_date > CURRENT_DATE AS is_future
          FROM public.principal_transfer_requests
         WHERE id = ${request.id}::uuid
           AND tenant_id = ${request.tenant_id}::uuid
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
  const due = await prisma.$queryRaw<PrincipalTransferRow[]>(Prisma.sql`
    SELECT id, tenant_id, school_id, from_principal_id, to_principal_id,
           reason, effective_date
      FROM public.principal_transfer_requests
     WHERE status = 'scheduled'
       AND effective_date <= CURRENT_DATE
     ORDER BY effective_date ASC, id ASC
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
