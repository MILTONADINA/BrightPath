import { Prisma } from '@prisma/client';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

interface PrincipalInvitation {
  id: string;
  tenant_id: string;
  display_name: string;
  phone?: string | null;
}

/** Domain rows required when a group-onboarding principal redeems a token. */
export async function provisionInvitedPrincipal(
  tx: Prisma.TransactionClient,
  invitation: PrincipalInvitation,
  userId: string,
  organizationId: string,
  acceptedAt: Date,
): Promise<string> {
  const hireDate = new Date(
    `${await resolveTenantLocalDate(tx, invitation.tenant_id, acceptedAt)}T00:00:00.000Z`,
  );
  const staff = await tx.staff.create({
    data: {
      tenant_id: invitation.tenant_id,
      organization_id: organizationId,
      user_id: userId,
      profile_id: userId,
      staff_number: `PR-${invitation.id.replace(/-/g, '').toUpperCase()}`,
      employee_type: 'full_time',
      designation: 'Principal',
      // No date of birth is collected on principal invitation. An unknown fact
      // is stored as null (INV-TRUTH-040), never a placeholder date.
      date_of_birth: null,
      gender: 'not_specified',
      phone: invitation.phone ?? '',
      hire_date: hireDate,
      employment_status: 'active',
    },
    select: { id: true },
  });
  return staff.id;
}
