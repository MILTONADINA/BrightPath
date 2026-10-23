import type { SchoolKey, TenantKey } from './accounts';

/**
 * First name of the student seeded for a school. The seed writes it and the
 * admin /students journey looks for it, so both read it from here: a rename
 * can no longer leave a spec expecting text the seed never creates.
 */
export const learnerFirstName = (t: TenantKey, s: SchoolKey): string => `Learner${t}${s}`;
