import {
  ConflictException,
  HttpException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * StaffCoreService.create: the client-facing error for a failed staff-record
 * transaction, thrown after compensation and seat settlement have run.
 */
export function rethrowStaffCreateFailure(error: unknown): never {
  // A deliberately-thrown HttpException (e.g. NotFound 'Tenant has no
  // organization defined', or a validation 400) already carries the correct
  // client status — re-throw it as-is. Wrapping it in a 500 would mask the
  // real status AND fire a false Sentry alert.
  if (error instanceof HttpException) {
    throw error;
  }
  // A duplicate staff_number (unique[tenant_id, staff_number]) is a client
  // conflict, not a server fault — 409, not a 500 + false Sentry alert. The
  // wrapping InternalServerError would otherwise mask P2002 from the filter.
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new ConflictException(
      'A staff member with this staff number already exists',
    );
  }
  throw new InternalServerErrorException('Failed to create staff records');
}
