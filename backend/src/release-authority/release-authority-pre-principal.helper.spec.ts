/**
 * The three pre-principal operations as a manifest names them: the execution
 * ids of the catalogue vocabulary's closed list, the same ids the execution
 * registry declares and the build catalogue carries. A missing or duplicated
 * catalogue entry fails closed.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRE_PRINCIPAL_CATALOGUE_IDS as PRE_PRINCIPAL_OPERATION_IDS } from '../common/release-pre-principal-ids';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { executionOperationId } from './release-authority-execution-registry.helper';
import {
  PRE_PRINCIPAL_MANIFEST_IDS,
  prePrincipalManifestIds,
} from './release-authority-pre-principal.helper';

describe('pre-principal manifest ids', () => {
  it("are the execution registry's ids of the vocabulary's three, in its order", () => {
    expect(PRE_PRINCIPAL_MANIFEST_IDS).toEqual(
      PRE_PRINCIPAL_OPERATION_IDS.map((id) => {
        const entry = RELEASE_CATALOGUE_ENTRIES.find(
          (e) => e.catalogue_operation_id === id,
        );
        return executionOperationId(entry?.binding ?? '');
      }),
    );
    expect(Object.isFrozen(PRE_PRINCIPAL_MANIFEST_IDS)).toBe(true);
    expect(PRE_PRINCIPAL_MANIFEST_IDS).not.toContain(
      'backend:POST /api/v1/auth/web-session/setup/complete',
    );
  });

  it('are ids of the build catalogue that admission checks manifests against', () => {
    const built = JSON.parse(
      readFileSync(
        join(__dirname, '..', '..', 'operation-catalogue.json'),
        'utf8',
      ),
    ) as { operations: { id: string }[] };
    const ids = new Set(built.operations.map((op) => op.id));
    for (const id of PRE_PRINCIPAL_MANIFEST_IDS) expect(ids.has(id)).toBe(true);
  });

  it('fail closed when an entry is missing or duplicated', () => {
    const [login, ...rest] = RELEASE_CATALOGUE_ENTRIES.filter((e) =>
      PRE_PRINCIPAL_OPERATION_IDS.includes(e.catalogue_operation_id),
    );
    expect(prePrincipalManifestIds(rest)[0]).toBe(
      `unresolved-pre-principal:${login.catalogue_operation_id}`,
    );
    expect(prePrincipalManifestIds([login, login, ...rest])[0]).toBe(
      `unresolved-pre-principal:${login.catalogue_operation_id}`,
    );
  });
});
