import { BadRequestException } from '@nestjs/common';

/**
 * Parse an optional caller-supplied date-query param into a Date, rejecting a
 * malformed value with a clean 400 instead of letting `new Date('garbage')`
 * (Invalid Date) flow into a Prisma date filter and surface as an opaque 500.
 * Returns undefined for an absent/empty value (filter simply not applied).
 */
export function toValidDate(
  value: string | undefined,
  label = 'date',
): Date | undefined {
  if (value === undefined || value === '') return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Invalid ${label}`);
  }
  return parsed;
}
