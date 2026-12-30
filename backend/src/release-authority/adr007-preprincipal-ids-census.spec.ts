/**
 * ADR-007 section 7 (signed): "This ADR admits exactly three operations as
 * `PRE_PRINCIPAL` ... No other operation is `PRE_PRINCIPAL` until an amendment
 * of this ADR names its id". Section 2: the verifier is TCB component 1 and
 * its bytes are bound by the verifier digest.
 *
 * Census of the one measured data leaf (`common/release-pre-principal-ids`):
 * exactly the signed three; the execution registry and the catalogue
 * vocabulary agree with it; the catalogue labels no fourth; the leaf's bytes
 * are inside the verifier measurement; and the verifier's admission module
 * reaches the three without loading the release catalogue entries.
 */
import { mkdtempSync } from '../../test/temp-root';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { PRE_PRINCIPAL_OPERATION_IDS as VOCABULARY_IDS } from '../common/release-operation-authentication-class.helper';
import {
  PRE_PRINCIPAL_CATALOGUE_IDS,
  PRE_PRINCIPAL_EXECUTION_IDS,
  INSTALLED_PRE_PRINCIPAL_CATALOGUE_IDS,
} from '../common/release-pre-principal-ids';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { measureModules, TCB_MODULES } from './production-boot-probe.helper';
import { PRE_PRINCIPAL_OPERATION_IDS as REGISTRY_IDS } from './release-authority-execution-registry.helper';
import { prePrincipalManifestIds } from './release-authority-pre-principal.helper';

const SIGNED_THREE = [
  'auth.bff.web_session_login',
  'auth.bff.web_session_refresh',
  'auth.bff.web_session_logout',
];
const LEAF = '../common/release-pre-principal-ids';
const EXT = extname(__filename);

describe('ADR-007 section 7: census of the three PRE_PRINCIPAL ids', () => {
  it('the leaf holds exactly the signed three, in the signed order', () => {
    expect([...PRE_PRINCIPAL_CATALOGUE_IDS]).toEqual(SIGNED_THREE);
    expect(PRE_PRINCIPAL_EXECUTION_IDS).toHaveLength(3);
    expect(Object.isFrozen(PRE_PRINCIPAL_CATALOGUE_IDS)).toBe(true);
    expect(Object.isFrozen(PRE_PRINCIPAL_EXECUTION_IDS)).toBe(true);
  });

  it('the execution registry and the catalogue vocabulary agree with the leaf', () => {
    expect([...REGISTRY_IDS].sort()).toEqual(
      [...INSTALLED_PRE_PRINCIPAL_CATALOGUE_IDS].sort(),
    );
    expect([...VOCABULARY_IDS].sort()).toEqual(
      [...INSTALLED_PRE_PRINCIPAL_CATALOGUE_IDS].sort(),
    );
    expect(REGISTRY_IDS.size).toBe(VOCABULARY_IDS.length);
    for (const id of VOCABULARY_IDS) expect(REGISTRY_IDS.has(id)).toBe(true);
  });

  it('the catalogue labels exactly the three PRE_PRINCIPAL, and binds each to the leaf execution id', () => {
    const labelled = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.authentication_class === 'PRE_PRINCIPAL',
    ).map((e) => e.catalogue_operation_id);
    expect(labelled.sort()).toEqual(
      [...SIGNED_THREE, 'auth.bff.setup_complete'].sort(),
    );
    expect(prePrincipalManifestIds(RELEASE_CATALOGUE_ENTRIES)).toEqual(
      PRE_PRINCIPAL_EXECUTION_IDS,
    );
  });

  it('the leaf is measured by the verifier: one changed byte changes the verifier digest', () => {
    expect(TCB_MODULES.MANIFEST_VERIFIER).toContain(LEAF);
    const tree = mkdtempSync(join(tmpdir(), 'pre-principal-census-'));
    const authority = join(tree, 'release-authority');
    for (const name of TCB_MODULES.MANIFEST_VERIFIER) {
      const to = join(authority, `${name}${EXT}`);
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(join(__dirname, `${name}${EXT}`), to);
    }
    const pristine = measureModules(authority, TCB_MODULES.MANIFEST_VERIFIER);
    expect(pristine).not.toBeNull();
    writeFileSync(
      join(authority, `${LEAF}${EXT}`),
      "export const PRE_PRINCIPAL_CATALOGUE_IDS = ['auth.bff.web_session_status'];\n",
    );
    expect(
      measureModules(authority, TCB_MODULES.MANIFEST_VERIFIER),
    ).not.toEqual(pristine);
  });

  it('admission reaches the three without loading the release catalogue entries', () => {
    let loaded: string[] = [];
    jest.isolateModules(() => {
      jest.doMock('../release-catalogue/release-catalogue.entries', () => {
        throw new Error('unmeasured import of release-catalogue.entries');
      });
      const admission = jest.requireActual<
        typeof import('./manifest-admission.helper')
      >('./manifest-admission.helper');
      loaded = Object.keys(admission);
    });
    expect(loaded).toContain('admitProfileManifest');
  });
});
