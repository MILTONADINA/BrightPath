import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { DISABLED_PROFILE_STATUSES } from './account-access-status';
import { UNAVAILABLE_TARGET_STATUSES } from './impersonation-authority.helper';
import {
  ACCOUNT_STATUSES,
  type AccountStatus,
} from '../identity/identity-account-status.rules';

/**
 * INV-AUTHZ-195: every account state whose access effect the approved
 * documents decide is in the one access-ending list, and no access-ending
 * path keeps its own copy of that list.
 *
 * Decided: suspended and compromised deny new work at the next protected
 * boundary (BLUEPRINT.md 3.9 "Logout, compromise, ... deny new
 * NestJS-authorized work"; "Refresh, logout, and bounded revocation
 * propagation" item 2). pending/restricted/closed effects are OPEN under
 * DECISION::BP-ACCOUNT-STATUS-001 and are deliberately not asserted here.
 */
const DECIDED_BLOCKING: readonly AccountStatus[] = ['suspended', 'compromised'];

const ACCESS_ROOTS = ['auth', 'auth-ceremonies', 'identity'];
const SRC = join(__dirname, '..');
const CANONICAL = 'auth/account-access-status.ts';
const COPY = /'suspended',\s*'(?:compromised|archived)'/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.ts$/.test(name) && !/\.(spec|test)\.ts$/.test(name) ? [path] : [];
  });
}

describe('INV-AUTHZ-195 account states that end access', () => {
  it('every document-decided blocking account state ends API access, and the list only names vocabulary or legacy states', () => {
    for (const status of DECIDED_BLOCKING) {
      expect(ACCOUNT_STATUSES).toContain(status);
      expect(DISABLED_PROFILE_STATUSES).toContain(status);
    }
    expect(DISABLED_PROFILE_STATUSES).not.toContain('active');
    expect(Object.isFrozen(DISABLED_PROFILE_STATUSES)).toBe(true);
  });

  it('the impersonation target refusal covers every access-ending state', () => {
    for (const status of DISABLED_PROFILE_STATUSES) {
      expect(UNAVAILABLE_TARGET_STATUSES).toContain(status);
    }
  });

  it('no access-ending path under auth, auth-ceremonies or identity keeps its own copy of the list', () => {
    const copies = ACCESS_ROOTS.flatMap((root) => sources(join(SRC, root)))
      .filter((path) => relative(SRC, path) !== CANONICAL)
      .filter((path) => COPY.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path));
    expect(copies).toEqual([]);
  });
});
