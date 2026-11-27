import type { Account, SchoolKey, TenantKey } from './accounts';

/**
 * First name of the student seeded for a school. The seed writes it and the
 * admin /students journey looks for it, so both read it from here: a rename
 * can no longer leave a spec expecting text the seed never creates.
 */
export const learnerFirstName = (t: TenantKey, s: SchoolKey): string => `Learner${t}${s}`;

/** Display name the seed gives the school-1 teacher of a tenant; specs and the staff leak check expect it. */
export const teacherName = (t: TenantKey): string => `E2E Teacher ${t}`;

const ROLE_LABEL: Record<Account['role'], string> = {
  owner: 'E2E Owner',
  seeder: 'E2E Seeder',
  seeder2: 'E2E School 2 Admin',
  admin: 'E2E Admin',
  principal: 'E2E Principal',
  finance: 'E2E Finance',
  teacher: 'E2E Teacher',
  parent: 'E2E Parent',
  student: 'E2E Student',
};

/** Display name the seed gives an account of a role in a tenant: one place for the seed and the leak check. */
export const displayNameOf = (role: Account['role'], t: TenantKey): string => `${ROLE_LABEL[role]} ${t}`;

/** Second student of a school, in the same class: a record of the caller's OWN school that is not the primary one. */
export const siblingFirstName = (t: TenantKey, s: SchoolKey): string => `Sibling${t}${s}`;

/** Admission number of the n-th seeded student of a school (1 = primary, 2 = same-school sibling). */
export const admissionNumberOf = (t: TenantKey, s: SchoolKey, n: 1 | 2): string => `E2E-${t}-${s.toUpperCase()}-00${n}`;

/**
 * The admission number of a student whose row exists. psql prints a NULL column
 * as '' (or not at all), and an empty string is no admission number: that row
 * is broken data, so it stops the seed instead of getting an invented number
 * that no record carries.
 */
export function storedAdmissionNumber(stored: string | undefined): string {
  if (stored === undefined || stored.trim() === '') throw new Error('The stored student has no admission number; fix or remove the row before seeding.');
  return stored;
}

/** The invoice the seed creates for a school's primary student; the invoice leak checks look for it. */
export const invoiceNumberOf = (t: TenantKey, s: SchoolKey): string => `E2E-INV-${t}-${s.toUpperCase()}-001`;

/** Class of a school: unique per tenant and year, so each school has its own. */
export const className = (s: SchoolKey): string => (s === 's1' ? '1A' : '1B');

/** A second class of the same school (no teacher): a same-school record that is not the primary class. */
export const siblingClassName = (s: SchoolKey): string => (s === 's1' ? '1C' : '1D');

/** Whole-token match: `1A` must not also match `11A` or `1AB`. */
export const classNamePattern = (s: SchoolKey): RegExp => new RegExp(`(?<![A-Za-z0-9])${className(s)}(?![A-Za-z0-9])`);

/**
 * The same token read from a table: innerText joins adjacent cells with no
 * separator ("Students1AForm 1-40"), so a header word may sit before it and the next
 * cell's capital right after it. A digit before it, or a lowercase letter or digit after
 * it, still means another name (11A, 1A2, 1Ab); the seeded names are 1A to 1D.
 */
export const classCellPattern = (s: SchoolKey): RegExp => new RegExp(`(?<![0-9])${className(s)}(?![a-z0-9])`);
