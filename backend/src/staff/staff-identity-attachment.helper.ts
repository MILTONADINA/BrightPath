import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CreateStaffDto } from './dto/create-staff.dto';
import { fenceProvisioningIdentityAttachment } from '../common/provisioning-custody-fence.helper';

export class StaffIdentityCollision extends ConflictException {
  constructor() {
    super('Account provisioning is not permitted');
  }
}

/** Unique INSERTs, never scope-changing upserts: absence reads are not a lock. */
export async function createStaffIdentityRows(
  tx: Prisma.TransactionClient,
  dto: CreateStaffDto,
  userId: string,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  await fenceProvisioningIdentityAttachment(tx, userId, tenantId);
  try {
    await tx.profiles.create({
      data: {
        id: userId,
        tenant_id: tenantId,
        school_id: organizationId,
        organization_id: organizationId,
        full_name: dto.fullName,
        email: dto.email,
        phone: dto.phone ?? null,
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      },
    });
    const [firstName, ...lastNameParts] = dto.fullName.trim().split(/\s+/);
    await tx.public_users.create({
      data: {
        id: userId,
        tenant_id: tenantId,
        email: dto.email,
        phone: dto.phone ?? null,
        first_name: firstName,
        last_name: lastNameParts.join(' '),
        status: 'active',
      },
    });
  } catch (error) {
    // A uniqueness conflict here is an identity attachment collision, not a
    // duplicate staff number. The transaction rolls back; Auth is NOT ours to
    // delete, even when the earlier provider response carried our marker.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new StaffIdentityCollision();
    }
    throw error;
  }
}
