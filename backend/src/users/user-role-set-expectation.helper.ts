import { BadRequestException } from '@nestjs/common';
import { normalizeRole } from '../auth/app-roles';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** A stored role row's name in its canonical form; an unknown one is refused. */
export function canonicalStoredRole(role: string): string {
  const normalized = normalizeRole(role);
  if (!normalized)
    throw new BadRequestException(`Invalid stored role: ${role}`);
  return normalized;
}

const sameRoles = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((role) => b.has(role));

/**
 * BM-064: a replacement sends a full set, so one built on a read that predates
 * another write would grant a removed role again. Refuse it unless the stored
 * set is still the one the caller read, or already is the one asked for (a
 * repeated save changes no role). Call this inside the writing transaction.
 * The refusal carries no role, id or school; the caller reads again.
 */
export function assertRoleSetAsRead(sets: {
  current: ReadonlySet<string>;
  expected: ReadonlySet<string>;
  desired: ReadonlySet<string>;
}): void {
  const { current, expected, desired } = sets;
  if (sameRoles(current, expected) || sameRoles(current, desired)) return;
  throw new DomainException(
    ErrorCode.SYNC_CONFLICT,
    'These roles changed after they were read. Nothing was saved.',
  );
}
