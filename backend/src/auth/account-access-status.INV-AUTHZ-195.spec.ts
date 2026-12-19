// INV-VERIFY-024-CLASS: Enumerates every production source under auth, auth-ceremonies and identity and asserts none keeps its own copy of the access-ending status list.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';
import { DISABLED_PROFILE_STATUSES } from './account-access-status';
import { UNAVAILABLE_TARGET_STATUSES } from './impersonation-authority.helper';
import { snapshotRevokedFromRow } from '../auth-ceremonies/authorization-snapshot.service';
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
/** Pre-vocabulary row states that already ended access before feature 21. */
const LEGACY_BLOCKING = ['archived', 'disabled'];

const ACCESS_ROOTS = ['auth', 'auth-ceremonies', 'identity'];
const SRC = join(__dirname, '..');
const CANONICAL = 'auth/account-access-status.ts';
/** States an access-ending path may name beside the one list (lockout, revocation). */
const BESIDE_LIST = ['locked', 'revoked'];

/**
 * An array literal (bare, or the argument of `new Set(...)`) is a copy of the
 * access-ending list when its string literals name a list member together with
 * another access-ending state, or any one list member other than `suspended`
 * (which tenant lifecycle lists also name). A list naming `active` is a vocabulary, not an access-ending list.
 * Order, spacing, quoting and the container do not matter.
 */
function statusListCopies(source: string, file = 'x.ts'): string[][] {
  const ending = new Set([...DISABLED_PROFILE_STATUSES, ...BESIDE_LIST]);
  const found: string[][] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isArrayLiteralExpression(node)) {
      const literals = node.elements
        .filter(ts.isStringLiteralLike)
        .map((element) => element.text);
      const named = literals.filter((text) => ending.has(text));
      const members = named.filter((text) =>
        DISABLED_PROFILE_STATUSES.includes(text),
      );
      const isCopy =
        !literals.includes('active') &&
        members.length > 0 &&
        (named.length >= 2 || members[0] !== 'suspended');
      if (isCopy) found.push(literals);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true));
  return found;
}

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
    expect([...DISABLED_PROFILE_STATUSES].sort()).toEqual(
      [...DECIDED_BLOCKING, ...LEGACY_BLOCKING].sort(),
    );
    for (const legacy of LEGACY_BLOCKING) {
      expect(ACCOUNT_STATUSES).not.toContain(legacy);
    }
    expect(DISABLED_PROFILE_STATUSES).not.toContain('active');
    expect(Object.isFrozen(DISABLED_PROFILE_STATUSES)).toBe(true);
  });

  it('the impersonation target refusal covers every access-ending state', () => {
    // Gate [34b]: the corpus is an import the vacuity detector cannot prove
    // non-empty, so prove it here — an empty list would refuse nothing and
    // pass whatever the product does.
    expect(DISABLED_PROFILE_STATUSES.length).toBeGreaterThan(0);
    for (const status of DISABLED_PROFILE_STATUSES) {
      expect(UNAVAILABLE_TARGET_STATUSES).toContain(status);
    }
  });

  it('the public_users snapshot revocation covers every access-ending state', () => {
    for (const status of [...DISABLED_PROFILE_STATUSES, ...BESIDE_LIST]) {
      expect(snapshotRevokedFromRow({ status })).toBe(true);
    }
    expect(snapshotRevokedFromRow({ status: 'active' })).toBe(false);
  });

  it('no access-ending path under auth, auth-ceremonies or identity keeps its own copy of the list', () => {
    const copies = ACCESS_ROOTS.flatMap((root) => sources(join(SRC, root)))
      .filter((path) => relative(SRC, path) !== CANONICAL)
      .filter((path) => statusListCopies(readFileSync(path, 'utf8')).length)
      .map((path) => relative(SRC, path));
    expect(copies).toEqual([]);
  });

  it('the copy detector finds a copy in any order or container, and passes spreads, tenant lists and the vocabulary', () => {
    const copies = [
      "const a = ['suspended', 'compromised', 'archived', 'disabled'];",
      "const a = ['locked', 'archived', 'suspended', 'disabled'];",
      'const a = new Set(["disabled", "suspended", "locked", "revoked"]);',
      "if (['locked', 'suspended'].includes(s)) deny();",
      'const a = [`archived`];',
    ];
    for (const source of copies) {
      expect(statusListCopies(source)).toHaveLength(1);
    }
    const allowed = [
      "const a = ['locked', ...DISABLED_PROFILE_STATUSES];",
      "const a = new Set(['locked', 'revoked', ...DISABLED_PROFILE_STATUSES]);",
      "const a = ['decommissioned', 'suspended', 'cancelled', 'terminated'];",
      "const a = ['restricted', 'suspended'] as const;",
      "const a = ['pending', 'active', 'restricted', 'compromised', 'suspended', 'closed'] as const;",
    ];
    for (const source of allowed) {
      expect(statusListCopies(source)).toEqual([]);
    }
  });
});
