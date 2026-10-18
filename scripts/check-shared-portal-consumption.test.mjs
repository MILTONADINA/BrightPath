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
    mkdir(resolve(portalRoot, 'src/lib/rbac'), { recursive: true }),
    mkdir(resolve(portalRoot, 'src/contexts'), { recursive: true }),
    mkdir(resolve(portalRoot, 'src/hooks/useCapabilities'), { recursive: true }),
    mkdir(resolve(sharedRoot, 'src/roles'), { recursive: true }),
  ]);

  const paths = {
    portalManifest: resolve(portalRoot, 'package.json'),
    sharedManifest: resolve(sharedRoot, 'package.json'),
    apiClient: resolve(portalRoot, 'src/lib/api/backend-api-client.ts'),
    roleBridge: resolve(portalRoot, 'src/lib/rbac-constants.ts'),
    authUtils: resolve(portalRoot, 'src/contexts/auth-utils.ts'),
    featurePermissions: resolve(portalRoot, 'src/lib/rbac.tsx'),
    roleDefinitions: resolve(portalRoot, 'src/lib/rbac/roles.ts'),
    sharedRoles: resolve(sharedRoot, 'src/roles/constants.ts'),
  };

  const roleNames = Array.from({ length: 60 }, (_, index) => `role_${index}`);
  const capabilityFiles = [
    'roles-admin.ts',
    'roles-academic.ts',
    'roles-extended.ts',
    'roles-support.ts',
    'roles-tertiary.ts',
  ];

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
    writeFile(
      paths.authUtils,
      "import { normalizeRole } from '@/lib/rbac-constants';\nnormalizeRole('admin');\n",
    ),
    writeFile(
      paths.featurePermissions,
      "import { PERMISSIONS } from '@/lib/rbac-constants';\nexport const FEATURE_PERMISSIONS = Object.entries(PERMISSIONS);\n",
    ),
    writeFile(
      paths.roleDefinitions,
      "import { APP_ROLES } from '@brightpath/shared/roles';\nexport const ROLES = APP_ROLES;\n",
    ),
    writeFile(
      paths.sharedRoles,
      `export const APP_ROLES = {\n${roleNames
        .map((role, index) => `  ROLE_${index}: '${role}',`)
        .join('\n')}\n};\n`,
    ),
    ...capabilityFiles.map((file, fileIndex) =>
      writeFile(
        resolve(portalRoot, 'src/hooks/useCapabilities', file),
        fileIndex === 0
          ? `export const TABLE = {\n${roleNames
              .slice(0, 50)
              .map((role) => `  ${role}: {},`)
              .join('\n')}\n};\n`
          : 'export const TABLE = {};\n',
      ),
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

test('fails when auth normalization regresses to a portal-local alias table', async (t) => {
  const { root, paths } = await fixture(t);
  await writeFile(
    paths.authUtils,
    "const ROLE_ALIASES = { university_bursar: 'finance' };\n",
  );

  assert.deepEqual(await sharedPortalConsumptionFailures(root), [
    'portal auth role normalization must consume the shared ROLE_ALIASES contract',
  ]);
});

test('fails when a capability table names a role outside shared APP_ROLES', async (t) => {
  const { root } = await fixture(t);
  await writeFile(
    resolve(root, 'apps/portal/src/hooks/useCapabilities/roles-support.ts'),
    'export const TABLE = {\n  phantom_officer: {},\n};\n',
  );

  assert.deepEqual(await sharedPortalConsumptionFailures(root), [
    'portal capability tables contain roles absent from shared APP_ROLES: phantom_officer',
  ]);
});
