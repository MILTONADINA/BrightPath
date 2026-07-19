import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { generateStaffNumber } from '../staff/staff-number.util';

type StaffCreateData = Omit<
  Prisma.staffUncheckedCreateInput,
  'staff_number'
>;

/**
 * Create the staff row, minting a high-entropy fallback staff_number when the
 * caller supplied none. A batch import can still race two rows onto the same
 * generated value in the same millisecond, so retry ONCE with a fresh number
 * on a P2002 (unique[tenant_id, staff_number]) rather than surfacing a 500.
 */
export async function createStaffRecordRow(
  prisma: PrismaService,
  data: StaffCreateData,
  suppliedNumber: string | undefined,
) {
  const select = { id: true, user_id: true, profile_id: true } as const;
  try {
    return await prisma.staff.create({
      data: { ...data, staff_number: suppliedNumber || generateStaffNumber() },
      select,
    });
  } catch (err: unknown) {
    if (
      !suppliedNumber &&
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      return prisma.staff.create({
        data: { ...data, staff_number: generateStaffNumber() },
        select,
      });
    }
    throw err;
  }
}
