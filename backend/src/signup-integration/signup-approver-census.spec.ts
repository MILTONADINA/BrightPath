/** INV-AUTHZ-557: no joined sign-up operation waits for a school approver. */
// INV-VERIFY-024-CLASS: Enumerates every production file of the joined sign-up parts to prove none consults an approver grant, which no single call can show.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { APPROVER_FAMILIES } from '../approver-grants/approver-families';

const SRC = join(__dirname, '..');

/** The joined parts; tenancy-lifecycle contributes its trial files only. */
const PARTS: readonly (readonly [folder: string, prefix: string])[] = [
  ['auth/self-signup', ''],
  ['school-signup', ''],
  ['signup-safeguards', ''],
  ['tenancy-lifecycle', 'trial-lifecycle'],
  ['signup-integration', ''],
  ['school-standing', ''],
];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /(?<!\.spec|\.test|\.spec-helper)\.ts$/.test(entry.name)
      ? [full]
      : [];
  });
}

const files = PARTS.flatMap(([folder, prefix]) =>
  sources(join(SRC, folder)).filter((file) =>
    file.slice(join(SRC, folder).length + 1).startsWith(prefix),
  ),
);
const APPROVER_USE =
  /approver-grants|NamedApprover|approverOperation|school\.named_approver|SignupApprovalBoundary|signup-approval-boundary/;
const matching = (pattern: (text: string) => boolean, from = files) =>
  from
    .filter((file) => pattern(readFileSync(file, 'utf8')))
    .map((file) => relative(SRC, file))
    .sort();

describe('INV-AUTHZ-557 approver census of the joined sign-up parts', () => {
  it('reads every part', () => {
    for (const [folder] of PARTS)
      expect(
        files.some((file) => relative(SRC, file).startsWith(`${folder}/`)),
      ).toBe(true);
  });

  it('consults the approver grant only in the unused boundary and its binding', () => {
    expect(matching((text) => APPROVER_USE.test(text))).toEqual([
      'signup-integration/signup-approval-boundary.helper.ts',
      'signup-integration/signup-integration.module.ts',
    ]);
  });

  it('names no approver family in any joined part', () => {
    expect(
      matching((text) =>
        APPROVER_FAMILIES.some((family) => text.includes(family)),
      ),
    ).toEqual([]);
  });

  it('has no caller of the boundary anywhere in the backend', () => {
    expect(
      matching((text) => text.includes('SignupApprovalBoundary'), sources(SRC)),
    ).toEqual([
      'signup-integration/signup-approval-boundary.helper.ts',
      'signup-integration/signup-integration.module.ts',
    ]);
  });
});
