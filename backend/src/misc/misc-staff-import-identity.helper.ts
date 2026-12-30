import { Prisma } from '@prisma/client';
import { declareProfileTenantBinding } from '../common/profile-tenant-binding.helper';
import { StaffIdentityCollision } from '../staff/staff-identity-attachment.helper';
import type { StaffImportProfileDto } from './dto/misc-staff-import.dto';

/** INV-TENANCY-027: unique inserts only; no adoption of an occupied identity. */
export async function createImportedStaffIdentity(
  tx: Prisma.TransactionClient,
  dto: StaffImportProfileDto,
  id: string,
  tenantId: string,
  organizationId: string,
) {
  await declareProfileTenantBinding(tx, 'provisioning_create');
  try {
    const profile = await tx.profiles.create({
      data: {
        id,
        tenant_id: tenantId,
        school_id: organizationId,
        organization_id: organizationId,
        full_name: dto.full_name,
        email: dto.email,
        phone: dto.phone ?? null,
        gender: dto.gender ?? null,
        status: 'active',
      },
      select: { id: true, tenant_id: true, full_name: true, email: true },
    });
    const [firstName, ...lastName] = dto.full_name.trim().split(/\s+/);
    await tx.public_users.create({
      data: {
        id,
        tenant_id: tenantId,
        email: dto.email!,
        phone: dto.phone ?? null,
        first_name: firstName || 'Staff',
        last_name: lastName.join(' '),
        status: 'active',
      },
    });
    return profile;
  } catch (error) {
    // Only these identity inserts establish a custody collision. A duplicate
    // employment/staff number must retain the ordinary safe compensation path.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    )
      throw new StaffIdentityCollision();
    throw error;
  }
}
