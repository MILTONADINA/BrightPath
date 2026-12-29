/**
 * INV-AUTHZ-045: the real staging loader reads a root made by the in-repo
 * staging generator with its `LIST_A` token. The key is a new throwaway one in
 * a temporary folder; no key, env or secrets file of any stack is read.
 *
 * Staging only: the loader refuses this root in a release-restricted runtime,
 * and the APPLIES the generator writes for every cell (the finance rows with
 * pending register cells included) means nothing anywhere else.
 * BP-PAYER-LINK-001 is LIST_C_DISABLED on the identity register; naming it here
 * admits it on a local staging stack and nowhere else (ledger BM-123).
 *
 * Runs on the host (gate [84]): the generator lives under deploy/.
 */
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { mkdtempSync } from '../../test/temp-root';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { resolveStagingReleaseAdmission } from './staging-boot-policy.loader';
import { SCHOOL_PROJECTION_CAPABILITIES } from './staging-projection-admission.helper';

const generator = resolve(
  __dirname,
  '../../../deploy/selfhost/staging/gen-staging-release-root.mjs',
);
const REQUESTED = ['LIST_A', 'BP-GUARDIAN-LINK-001', 'BP-PAYER-LINK-001'];

describe('INV-AUTHZ-045 the staging loader and a LIST_A release root', () => {
  let directory: string;
  let environment: Record<string, string>;

  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'bp-staging-list-a-'));
    const printed = execFileSync(
      process.execPath,
      [generator, directory, 'local-test', ...REQUESTED],
      { encoding: 'utf8' },
    );
    environment = {
      NODE_ENV: 'development',
      RELEASE_BOOT_POLICY_FILE: join(directory, 'boot-policy.json'),
      RELEASE_BOOT_POLICY_SHA256:
        /^RELEASE_BOOT_POLICY_SHA256=([a-f0-9]{64})$/m.exec(printed)?.[1] ?? '',
      RELEASE_PROFILE_MANIFEST_FILE: join(directory, 'profile-manifest.json'),
      RELEASE_ENVIRONMENT_ID: 'local-test',
    };
  });
  afterAll(() => rmSync(directory, { recursive: true, force: true }));

  it('accepts the root and admits every school capability the list names', () => {
    const admission = resolveStagingReleaseAdmission(environment);
    const listA: readonly string[] = LIST_A_OPERATION_IDS;
    expect([...admission.projection].sort()).toEqual(
      SCHOOL_PROJECTION_CAPABILITIES.filter((id) => listA.includes(id)).sort(),
    );
    expect(admission.projection.has('BP-ENROLMENT-BATCH-001')).toBe(true);
    expect(admission.admitted.has('BP-PAYER-LINK-001')).toBe(true);
    expect(admission.finance.admitted.has('BP-FEE-POLICY-DRAFT-001')).toBe(
      true,
    );
  });

  it('refuses the same root in a release-restricted runtime', () => {
    expect(() =>
      resolveStagingReleaseAdmission({
        ...environment,
        NODE_ENV: 'production',
      }),
    ).toThrow('Staging release authority refused in restricted runtime');
  });

  it('requests no requirement whose every catalogue entry is deny-only', () => {
    const requested = [...LIST_A_OPERATION_IDS, ...REQUESTED.slice(1)];
    const denied = requested.filter((id) => {
      const entries = RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => entry.requirement_id === id,
      );
      return (
        entries.length > 0 && entries.every((entry) => entry.deny_only === true)
      );
    });
    expect(denied).toEqual([]);
  });
});
