import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  sharedPortalConsumptionFailures,
} from './check-shared-portal-consumption.mjs';

async function fixture(t) {
  const root = await mkdtemp(resolve(tmpdir(), 'brightpath-shared-portal-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));

  const portalRoot = resolve(root, 'apps/portal');
  const sharedRoot = resolve(root, 'packages/shared');
  await Promise.all([
    mkdir(resolve(portalRoot, 'src/lib/api'), { recursive: true }),
    mkdir(resolve(sharedRoot), { recursive: true }),
  ]);

  const paths = {
    portalManifest: resolve(portalRoot, 'package.json'),
    sharedManifest: resolve(sharedRoot, 'package.json'),
    apiClient: resolve(portalRoot, 'src/lib/api/backend-api-client.ts'),
    roleBridge: resolve(portalRoot, 'src/lib/rbac-constants.ts'),
  };

  await Promise.all([
    writeFile(
      paths.portalManifest,
      JSON.stringify({
        dependencies: { '@brightpath/shared': 'workspace:*' },
      }),
    ),
    writeFile(
      paths.sharedManifest,
      JSON.stringify({
        exports: {
          './api': './src/api/index.ts',
          './roles': './src/roles/constants.ts',
        },
      }),
    ),
    writeFile(
      paths.apiClient,
      "import { createAuthenticatedApiClient } from '@brightpath/shared/api';\ncreateAuthenticatedApiClient({});\n",
    ),
    writeFile(
      paths.roleBridge,
      "export { APP_ROLES, ROLE_HIERARCHY } from '@brightpath/shared/roles';\n",
    ),
  ]);

  return { root, paths };
}

test('accepts a portal that consumes both shared integration surfaces', async (t) => {
  const { root } = await fixture(t);

  assert.deepEqual(await sharedPortalConsumptionFailures(root), []);
});

test('fails when the portal workspace dependency is removed', async (t) => {
  const { root, paths } = await fixture(t);
  await writeFile(paths.portalManifest, JSON.stringify({ dependencies: {} }));

  assert.deepEqual(await sharedPortalConsumptionFailures(root), [
    'apps/portal must declare @brightpath/shared as a workspace dependency',
  ]);
});

test('fails when portal API construction regresses to a local client', async (t) => {
  const { root, paths } = await fixture(t);
  await writeFile(paths.apiClient, "import axios from 'axios';\naxios.create({});\n");

  assert.deepEqual(await sharedPortalConsumptionFailures(root), [
    'portal backend-api-client must construct its client through @brightpath/shared/api',
  ]);
});

test('fails when portal RBAC regresses to local role tables', async (t) => {
  const { root, paths } = await fixture(t);
  await writeFile(
    paths.roleBridge,
    "export const APP_ROLES = { ADMIN: 'admin' };\n",
  );

  assert.deepEqual(await sharedPortalConsumptionFailures(root), [
    'portal rbac-constants must re-export shared roles without local role tables',
  ]);
});
