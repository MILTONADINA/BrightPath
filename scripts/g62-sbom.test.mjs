// INV-SEC-068 / INV-VERIFY-001: verifySurface is the same acceptance boundary used by all.
import assert from 'node:assert/strict';
import test from 'node:test';
import { join } from 'node:path';
import { fixture, put, source, proof, repo } from './g62-fixture.mjs';
import { LOCKFILE_PROPERTY, sha256File, surfaceClosure, SURFACES, verifySurface } from './sbom.mjs';
test('SBOM verification clean/fail/restore for every deployable surface', (t) => {
  const root = fixture(t);
  for (const name of Object.keys(SURFACES)) {
    const digest = sha256File(join(repo, SURFACES[name].lockfile));
    const components = [...surfaceClosure(name).required].map((id) => {
      const split = id.lastIndexOf('@');
      const name = id.slice(0, split);
      const version = id.slice(split + 1);
      return { type: 'library', name, version, purl: `pkg:npm/${name.replace('@', '%40')}@${version}` };
    });
    const doc = { bomFormat: 'CycloneDX', specVersion: '1.5', components,
      metadata: { properties: [{ name: LOCKFILE_PROPERTY, value: digest }] } };
    const path = `${name}.json`;
    put(root, path, JSON.stringify(doc));
    const clean = source(root, path);
    proof(t, `sbom-${name}`, () => {
      const result = verifySurface(name, join(root, path));
      if (result.ok) assert.match(result.message, /sbom: PASS/);
      return { code: result.ok ? 0 : 1, output: result.message };
    }, () => { const bad = JSON.parse(clean); bad.metadata.properties[0].value = 'stale'; put(root, path, JSON.stringify(bad)); },
    () => put(root, path, clean), /sbom: FAIL SBOM_LOCKFILE_MISMATCH/);
  }
});
