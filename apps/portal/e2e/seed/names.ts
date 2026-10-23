import type { SchoolKey, TenantKey } from './accounts';

/**
 * First name of the student seeded for a school. The seed writes it and the
 * admin /students journey looks for it, so both read it from here: a rename
 * can no longer leave a spec expecting text the seed never creates.
 */
export const learnerFirstName = (t: TenantKey, s: SchoolKey): string => `Learner${t}${s}`;

/** Display name the seed gives the school-1 teacher of a tenant; specs and the staff leak check expect it. */
export const teacherName = (t: TenantKey): string => `E2E Teacher ${t}`;

/** Class of a school: unique per tenant and year, so each school has its own. */
export const className = (s: SchoolKey): string => (s === 's1' ? '1A' : '1B');

/** Whole-token match: `1A` must not also match `11A` or `1AB`. */
export const classNamePattern = (s: SchoolKey): RegExp => new RegExp(`(?<![A-Za-z0-9])${className(s)}(?![A-Za-z0-9])`);
