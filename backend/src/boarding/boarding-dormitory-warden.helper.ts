import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type NullableStaffIdUpdate = string | null | { set?: string | null };

export interface DormitoryWardenFields {
  warden_id?: NullableStaffIdUpdate;
  assistant_warden_id?: NullableStaffIdUpdate;
}

type WardenValidationClient = Pick<PrismaService, 'staff'> &
  Partial<Pick<PrismaService, '$queryRaw'>>;

function assignedStaffId(value: NullableStaffIdUpdate | undefined) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return value.set;
  return value;
}

/**
 * Validate client-supplied dormitory staff FKs against the caller's tenant.
 * Prisma's backend role bypasses RLS, so the database FK alone accepts a live
 * row from any tenant. Null remains a valid explicit update that clears either
 * assignment.
 */
export async function assertDormitoryWardensInTenant(
  prisma: WardenValidationClient,
  tenantId: string,
  fields: DormitoryWardenFields,
  options: { lockStaffRows?: boolean; organizationId?: string } = {},
): Promise<void> {
  const assignments = [
    {
      id: assignedStaffId(fields.warden_id),
      missingMessage: 'Dormitory warden not found',
    },
    {
      id: assignedStaffId(fields.assistant_warden_id),
      missingMessage: 'Assistant dormitory warden not found',
    },
  ];

  const validate = async ({
    id,
    missingMessage,
  }: (typeof assignments)[number]) => {
    if (id === null || id === undefined) return;
    const staff = await prisma.staff.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        organization_id: options.organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!staff) throw new NotFoundException(missingMessage);
    if (options.lockStaffRows) {
      if (!prisma.$queryRaw) {
        throw new Error('Warden validation requires a transaction client');
      }
      const [locked] = await prisma.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`
            SELECT id
            FROM public.staff
            WHERE id = ${id}::uuid
              AND tenant_id = ${tenantId}::uuid
              ${options.organizationId ? Prisma.sql`AND organization_id = ${options.organizationId}::uuid` : Prisma.empty}
              AND deleted_at IS NULL
            FOR UPDATE
          `,
      );
      if (!locked) throw new NotFoundException(missingMessage);
    }
  };

  if (options.lockStaffRows) {
    // Always acquire multiple staff row locks in id order; two concurrent
    // dormitory edits that swap the warden and assistant must not deadlock.
    for (const assignment of assignments
      .filter(({ id }) => id !== null && id !== undefined)
      .sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
      await validate(assignment);
    }
    return;
  }
  await Promise.all(assignments.map(validate));
}
