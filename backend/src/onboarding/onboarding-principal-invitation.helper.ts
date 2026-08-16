import { Prisma } from '@prisma/client';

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
  const staff = await tx.staff.create({
    data: {
      tenant_id: invitation.tenant_id,
      organization_id: organizationId,
      user_id: userId,
      profile_id: userId,
      staff_number: `PR-${invitation.id.replace(/-/g, '').toUpperCase()}`,
      employee_type: 'full_time',
      designation: 'Principal',
      date_of_birth: new Date('1990-01-01'),
      gender: 'not_specified',
      phone: invitation.phone ?? '',
      hire_date: acceptedAt,
      employment_status: 'active',
    },
    select: { id: true },
  });
  return staff.id;
}
