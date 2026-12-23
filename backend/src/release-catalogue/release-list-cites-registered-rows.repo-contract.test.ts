/**
 * INV-AUTHZ-566: the release list names only registered release rows. No
 * admission step reads the requirement register, so the hand-written list is
 * held to it here. The register and the release profile are read, never written.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';

const product = (path: string): string =>
  readFileSync(resolve(__dirname, '../../../docs/product', path), 'utf8');

/** `requirement_id` is the fourth column of the register. */
const registered = new Set(
  product('PRODUCT_REQUIREMENT_REGISTER.csv')
    .split('\n')
    .slice(1)
    .map((line) => line.split(',')[3]),
);

const profile = product('release-profiles/FIRST_SCHOOL_PORTAL_V1.md');
const listA = new Set(
  [
    ...profile
      .slice(profile.indexOf('\n### A. '), profile.indexOf('\n### B. '))
      .matchAll(/^\| \d+ \| `(BP-[A-Z0-9-]+)` \|/gm),
  ].map((match) => match[1]),
);

describe('INV-AUTHZ-566 the release list cites registered rows', () => {
  it('reads a register and a list A, neither empty', () => {
    expect(registered.size).toBeGreaterThan(100);
    expect(listA.size).toBeGreaterThan(0);
  });

  it('the list rule: every LIST_A id is a register row on profile list A', () => {
    expect(
      LIST_A_OPERATION_IDS.filter(
        (id) => !registered.has(id) || !listA.has(id),
      ),
    ).toEqual([]);
  });
});
