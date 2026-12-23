import { ConflictException, Logger } from '@nestjs/common';
import {
  canonicalPersonId,
  canonicalSchoolId,
  canonicalTenantId,
} from '../auth/canonical-ids.helper';

/** Any uuid the database accepts, whatever its version. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The spelling of one kind of id, from auth/canonical-ids.helper. */
type Spell = (id: string) => string;

/**
 * feature-30 FR-034. An id in the one spelling of its kind, or null when the
 * value is not an id at all: absent, empty, not a string or not a uuid.
 */
export function canonicalId(value: unknown, spell: Spell): string | null {
  if (typeof value !== 'string') return null;
  const id = spell(value);
  return UUID.test(id) ? id : null;
}

/** The three ids a check answers for, or nothing: no id, no admission. */
export function checkedIds(
  tenant: unknown,
  school: unknown,
  person: unknown,
): { tenantId: string; schoolId: string; personId: string } | null {
  const tenantId = canonicalId(tenant, canonicalTenantId);
  const schoolId = canonicalId(school, canonicalSchoolId);
  const personId = canonicalId(person, canonicalPersonId);
  return tenantId && schoolId && personId
    ? { tenantId, schoolId, personId }
    : null;
}

/** Is the approver one of the authors of the work, however either is spelled? */
export function isAuthor(
  approverId: unknown,
  authorIds: readonly string[],
): boolean {
  const approver = canonicalId(approverId, canonicalPersonId);
  return authorIds.some((id) => canonicalPersonId(id) === approver);
}

/** The claimed tenant is the session's tenant, and both are ids. */
export function sameTenant(claimed: unknown, session: unknown): boolean {
  const tenantId = canonicalId(claimed, canonicalTenantId);
  return (
    tenantId !== null && tenantId === canonicalId(session, canonicalTenantId)
  );
}

function refuse(): never {
  new Logger('ApproverGrants').warn('denied: an id is absent or malformed');
  throw new ConflictException({ code: 'APPROVER_SCOPE_INVALID' });
}

/** A school, person or nomination id, or a refusal. */
export function requireId(value: unknown, spell: Spell): string {
  return canonicalId(value, spell) ?? refuse();
}

/**
 * For the ids the calling layers already vouch for (tenant, actor, intent):
 * present and in one spelling. An absent one would drop a query predicate.
 */
export function requirePresent(value: unknown, spell: Spell): string {
  if (typeof value !== 'string' || !value) return refuse();
  return spell(value);
}

/** A query answers for exactly these ids or not at all. */
export function allPresent(...values: unknown[]): boolean {
  return values.every((value) => typeof value === 'string' && value !== '');
}
