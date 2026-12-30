/**
 * INV-VERIFY-001 mutation proof for gate [79] (`node scripts/sbom.mjs --selftest`).
 *
 * Builds fixture lockfiles (npm package-lock v3 for the backend surface, pnpm-lock
 * v9 for the portal surface) and fixture CycloneDX SBOMs in a temp dir, then runs
 * the REAL verifySurface/generateAll against them. Every hostile case must be
 * rejected with exactly its rule; the clean cases must pass. No network and no
 * generator: this proves the verify/closure detectors, the part of gate [79] that
 * decides PASS/FAIL on what the generators produced.
 *
 * The dependencies are injected by scripts/sbom.mjs so this module adds no second
 * definition of any rule.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const NPM_LOCK = {
  name: 'fixture-backend',
  lockfileVersion: 3,
  requires: true,
  packages: {
    '': {
      name: 'fixture-backend',
      dependencies: { alpha: '1.0.0' },
      devDependencies: { devonly: '1.0.0' },
    },
    'node_modules/alpha': { version: '1.0.0', dependencies: { beta: '2.0.0' } },
    'node_modules/beta': { version: '2.0.0' },
    'node_modules/devonly': { version: '1.0.0', dev: true },
  },
};

const PNPM_LOCK = `lockfileVersion: '9.0'

importers:

  apps/portal:
    dependencies:
      '@scope/xray':
        specifier: 1.0.0
        version: 1.0.0
    devDependencies:
      devtool:
        specifier: 3.0.0
        version: 3.0.0

packages:

  '@scope/xray@1.0.0':
    resolution: {integrity: sha512-fixture}

  yankee@2.0.0:
    resolution: {integrity: sha512-fixture}

  devtool@3.0.0:
    resolution: {integrity: sha512-fixture}

snapshots:

  '@scope/xray@1.0.0':
    dependencies:
      yankee: 2.0.0

  yankee@2.0.0: {}

  devtool@3.0.0: {}
`;

const npmPurl = (id) => {
  const at = id.lastIndexOf('@');
  return `pkg:npm/${encodeURIComponent(id.slice(0, at)).replace('%2F', '/')}@${id.slice(at + 1)}`;
};
const comp = (id) => {
  const at = id.lastIndexOf('@');
  return { type: 'library', name: id.slice(0, at), version: id.slice(at + 1), purl: npmPurl(id) };
};

export function selftest({ verifySurface, generateAll, LOCKFILE_PROPERTY, sha256File }) {
  const failures = [];
  const dir = mkdtempSync(path.join(tmpdir(), 'bp-sbom-selftest-'));
  let n = 0;
  const file = (body) => {
    const f = path.join(dir, `f${n++}`);
    writeFileSync(f, typeof body === 'string' ? body : JSON.stringify(body));
    return f;
  };
  const sbom = (lockfile, components, over = {}) => ({
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    metadata: { properties: [{ name: LOCKFILE_PROPERTY, value: sha256File(lockfile) }] },
    components,
    ...over,
  });
  /** expect: 'PASS' or the rule the verify message must name. */
  const check = (name, surface, sbomFile, lockfile, expect) => {
    let r;
    try {
      r = verifySurface(surface, sbomFile, lockfile);
    } catch (e) {
      failures.push(`${name}: threw ${e.message}`);
      return;
    }
    const ok =
      expect === 'PASS'
        ? r.ok === true
        : r.ok === false && new RegExp(`FAIL ${expect}\\b`).test(r.message);
    if (!ok) failures.push(`${name}: expected ${expect}, got ${r.message}`);
  };
  try {
    const npmLock = file(NPM_LOCK);
    const pnpmLock = file(PNPM_LOCK);
    const npmClean = ['alpha@1.0.0', 'beta@2.0.0'].map(comp);
    const pnpmClean = ['@scope/xray@1.0.0', 'yankee@2.0.0'].map(comp);

    // Clean cases: must be accepted.
    check('clean npm fixture', 'backend', file(sbom(npmLock, npmClean)), npmLock, 'PASS');
    check(
      'clean pnpm fixture (scoped purl)',
      'portal',
      file(sbom(pnpmLock, pnpmClean)),
      pnpmLock,
      'PASS'
    );
    check(
      'clean pnpm fixture identified by group/name/version without purl',
      'portal',
      file(
        sbom(pnpmLock, [
          { group: '@scope', name: 'xray', version: '1.0.0' },
          { name: 'yankee', version: '2.0.0' },
        ])
      ),
      pnpmLock,
      'PASS'
    );
    check(
      'clean npm fixture with nested components',
      'backend',
      file(sbom(npmLock, [{ ...npmClean[0], components: [npmClean[1]] }])),
      npmLock,
      'PASS'
    );

    // Hostile SBOM documents.
    check('missing SBOM file', 'backend', path.join(dir, 'absent.json'), npmLock, 'SBOM_MISSING');
    check(
      'SBOM that is not JSON',
      'backend',
      file('{"bomFormat": "CycloneDX",'),
      npmLock,
      'SBOM_FORMAT'
    );
    check(
      'SBOM of the wrong format',
      'backend',
      file(sbom(npmLock, npmClean, { bomFormat: 'SPDX' })),
      npmLock,
      'SBOM_FORMAT'
    );
    check(
      'SBOM of the wrong spec version',
      'backend',
      file(sbom(npmLock, npmClean, { specVersion: '1.4' })),
      npmLock,
      'SBOM_FORMAT'
    );
    check('SBOM with zero components', 'backend', file(sbom(npmLock, [])), npmLock, 'SBOM_EMPTY');
    check(
      'SBOM with no components field',
      'portal',
      file(sbom(pnpmLock, undefined)),
      pnpmLock,
      'SBOM_EMPTY'
    );
    check(
      'SBOM without the lockfile digest property',
      'backend',
      file(sbom(npmLock, npmClean, { metadata: { properties: [] } })),
      npmLock,
      'SBOM_LOCKFILE_MISMATCH'
    );
    check(
      'SBOM bound to another lockfile',
      'portal',
      file(sbom(npmLock, pnpmClean)),
      pnpmLock,
      'SBOM_LOCKFILE_MISMATCH'
    );
    check(
      'npm SBOM missing a transitive production component',
      'backend',
      file(sbom(npmLock, [npmClean[0]])),
      npmLock,
      'SBOM_COMPONENT_MISSING'
    );
    check(
      'pnpm SBOM missing a transitive production component',
      'portal',
      file(sbom(pnpmLock, [pnpmClean[0]])),
      pnpmLock,
      'SBOM_COMPONENT_MISSING'
    );
    check(
      'npm SBOM with a wrong component version',
      'backend',
      file(sbom(npmLock, [npmClean[0], comp('beta@2.0.1')])),
      npmLock,
      'SBOM_COMPONENT_MISSING'
    );
    check(
      'npm SBOM listing a devDependency',
      'backend',
      file(sbom(npmLock, [...npmClean, comp('devonly@1.0.0')])),
      npmLock,
      'SBOM_COMPONENT_UNKNOWN'
    );
    check(
      'pnpm SBOM listing a component absent from the lockfile',
      'portal',
      file(sbom(pnpmLock, [...pnpmClean, comp('ghost@9.9.9')])),
      pnpmLock,
      'SBOM_COMPONENT_UNKNOWN'
    );
    check(
      'SBOM component with neither purl nor name/version',
      'backend',
      file(sbom(npmLock, [...npmClean, { type: 'library', name: 'nameless' }])),
      npmLock,
      'SBOM_COMPONENT_UNIDENTIFIED'
    );

    // Hostile lockfiles (each SBOM claims the fixture's real digest, so only the lockfile is at fault).
    const bound = (lock, comps) => file(sbom(lock, comps));
    const missingLock = path.join(dir, 'absent-lock');
    check(
      'missing lockfile',
      'backend',
      file(sbom(npmLock, npmClean)),
      missingLock,
      'SBOM_LOCKFILE_MISSING'
    );
    const npmGarbage = file('{ "lockfileVersion": 3, "packages": ');
    check(
      'unparseable npm lockfile',
      'backend',
      bound(npmGarbage, npmClean),
      npmGarbage,
      'SBOM_LOCKFILE_UNREADABLE'
    );
    const npmV1 = file({ lockfileVersion: 1, dependencies: { alpha: { version: '1.0.0' } } });
    check(
      'npm lockfile without packages[""] root',
      'backend',
      bound(npmV1, npmClean),
      npmV1,
      'SBOM_LOCKFILE_UNREADABLE'
    );
    const npmDangling = file({
      ...NPM_LOCK,
      packages: { ...NPM_LOCK.packages, 'node_modules/beta': undefined },
    });
    check(
      'npm lockfile with an unresolvable production edge',
      'backend',
      bound(npmDangling, npmClean),
      npmDangling,
      'SBOM_LOCKFILE_UNREADABLE'
    );
    const pnpmV6 = file(PNPM_LOCK.replace("lockfileVersion: '9.0'", "lockfileVersion: '6.0'"));
    check(
      'pnpm lockfile of an unsupported version',
      'portal',
      bound(pnpmV6, pnpmClean),
      pnpmV6,
      'SBOM_LOCKFILE_UNREADABLE'
    );
    const pnpmNoSnapshot = file(PNPM_LOCK.replace('  yankee@2.0.0: {}\n', ''));
    check(
      'pnpm lockfile missing a snapshot',
      'portal',
      bound(pnpmNoSnapshot, pnpmClean),
      pnpmNoSnapshot,
      'SBOM_LOCKFILE_UNREADABLE'
    );
    const pnpmNoImporter = file(PNPM_LOCK.replace('  apps/portal:', '  apps/other:'));
    check(
      'pnpm lockfile without the surface importer',
      'portal',
      bound(pnpmNoImporter, pnpmClean),
      pnpmNoImporter,
      'SBOM_LOCKFILE_UNREADABLE'
    );
    const npmEmpty = file({
      ...NPM_LOCK,
      packages: {
        '': { name: 'fixture-backend', devDependencies: { devonly: '1.0.0' } },
        'node_modules/devonly': NPM_LOCK.packages['node_modules/devonly'],
      },
    });
    check(
      'lockfile whose production closure is empty',
      'backend',
      bound(npmEmpty, npmClean),
      npmEmpty,
      'SBOM_CLOSURE_EMPTY'
    );

    // Surface floor: `all` may never certify fewer surfaces than MIN_SURFACES.
    const shrunk = generateAll(path.join(dir, 'all'), ['backend']);
    if (shrunk.ok !== false || !/FAIL only 1 surfaces/.test(shrunk.messages.join('\n')))
      failures.push(`a shrunken surface set: expected FAIL, got ${shrunk.messages.join(' | ')}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return failures;
}
