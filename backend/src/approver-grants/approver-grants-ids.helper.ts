import { ConflictException, Logger } from '@nestjs/common';

/** Any uuid the database accepts, whatever its version. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * feature-30 FR-034. The database compares a uuid whatever its letter case;
 * a comparison, a digest or a lock key in code does not, so every incoming id
 * is brought to one spelling here before it is used.
 *
 * A school, person or nomination id in that spelling, or null when the value
 * is not an id at all: absent, empty, not a string or not a uuid.
 */
export function canonicalId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.toLowerCase();
  return UUID.test(id) ? id : null;
}

/** The three ids a check answers for, or nothing: no id, no admission. */
export function checkedIds(
  tenant: unknown,
  school: unknown,
  person: unknown,
): { tenantId: string; schoolId: string; personId: string } | null {
  const tenantId = canonicalId(tenant);
  const schoolId = canonicalId(school);
  const personId = canonicalId(person);
  return tenantId && schoolId && personId
    ? { tenantId, schoolId, personId }
    : null;
}

function refuse(): never {
  new Logger('ApproverGrants').warn('denied: an id is absent or malformed');
  throw new ConflictException({ code: 'APPROVER_SCOPE_INVALID' });
}

/** A school, person or nomination id, or a refusal. */
export function requireId(value: unknown): string {
  return canonicalId(value) ?? refuse();
}

/**
 * For the ids the calling layers already vouch for (tenant, actor, intent):
 * present and in one spelling. An absent one would drop a query predicate.
 */
export function requirePresent(value: unknown): string {
  if (typeof value !== 'string' || !value) return refuse();
  return value.toLowerCase();
}

/** A query answers for exactly these ids or not at all. */
export function allPresent(...values: unknown[]): boolean {
  return values.every((value) => typeof value === 'string' && value !== '');
}
