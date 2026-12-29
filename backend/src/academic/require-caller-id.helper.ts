import type { BadRequestException, ForbiddenException } from '@nestjs/common';

/**
 * The caller id, or the calling service's own refusal. Use it inside the
 * `where` of the caller's profile lookup: arguments are evaluated first, so a
 * missing id refuses before Prisma is called (INV-TENANCY-001).
 */
export function requireCallerId(
  userId: string,
  Refusal: typeof BadRequestException | typeof ForbiddenException,
): string {
  if (!userId) {
    throw new Refusal('User not found or not associated with a tenant');
  }
  return userId;
}
