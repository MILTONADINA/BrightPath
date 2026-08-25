#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

export async function sharedPortalConsumptionFailures(repoRoot = scriptRoot) {
  const portalRoot = resolve(repoRoot, 'apps/portal');
  const sharedRoot = resolve(repoRoot, 'packages/shared');
  const [
    portalManifest,
    sharedManifest,
    apiClient,
    roleBridge,
    authUtils,
    featurePermissions,
    roleDefinitions,
    sharedRoles,
    ...capabilityTables
  ] =
    await Promise.all([
      readJson(resolve(portalRoot, 'package.json')),
      readJson(resolve(sharedRoot, 'package.json')),
      readFile(resolve(portalRoot, 'src/lib/api/backend-api-client.ts'), 'utf8'),
      readFile(resolve(portalRoot, 'src/lib/rbac-constants.ts'), 'utf8'),
      readFile(resolve(portalRoot, 'src/contexts/auth-utils.ts'), 'utf8'),
      readFile(resolve(portalRoot, 'src/lib/rbac.tsx'), 'utf8'),
      readFile(resolve(portalRoot, 'src/lib/rbac/roles.ts'), 'utf8'),
      readFile(resolve(sharedRoot, 'src/roles/constants.ts'), 'utf8'),
      ...[
        'roles-admin.ts',
        'roles-academic.ts',
        'roles-extended.ts',
        'roles-support.ts',
        'roles-tertiary.ts',
      ].map((file) =>
        readFile(
          resolve(portalRoot, 'src/hooks/useCapabilities', file),
          'utf8',
        ),
      ),
    ]);

  const failures = [];
  if (portalManifest.dependencies?.['@brightpath/shared'] !== 'workspace:*') {
    failures.push(
      'apps/portal must declare @brightpath/shared as a workspace dependency',
    );
  }

  if (!sharedManifest.exports?.['./api']) {
    failures.push('packages/shared must publish an explicit ./api export');
  }
  if (!sharedManifest.exports?.['./roles']) {
    failures.push('packages/shared must publish an explicit ./roles export');
  }

  const importsSharedApi =
    /from\s+['"]@brightpath\/shared\/api['"]/.test(apiClient);
  const constructsSharedClient = /\bcreateAuthenticatedApiClient\s*\(/.test(
    apiClient,
  );
  if (!importsSharedApi || !constructsSharedClient) {
    failures.push(
      'portal backend-api-client must construct its client through @brightpath/shared/api',
    );
  }

  const importsSharedRoles =
    /from\s+['"]@brightpath\/shared\/roles['"]/.test(roleBridge);
  const redeclaresRoles =
    /\b(?:const|let|var)\s+(?:APP_ROLES|ROLE_HIERARCHY|PERMISSIONS)\b/.test(
      roleBridge,
    );
  if (!importsSharedRoles || redeclaresRoles) {
    failures.push(
      'portal rbac-constants must re-export shared roles without local role tables',
    );
  }

  if (
    !/\bnormalizeRole\b/.test(authUtils) ||
    /\b(?:const|let|var)\s+ROLE_ALIASES\b/.test(authUtils)
  ) {
    failures.push(
      'portal auth role normalization must consume the shared ROLE_ALIASES contract',
    );
  }

  if (
    !/import\s*\{[^}]*PERMISSIONS[^}]*\}\s*from\s*['"]@\/lib\/rbac-constants['"]/.test(
      featurePermissions,
    ) ||
    /export\s+const\s+FEATURE_PERMISSIONS\s*=\s*\{/.test(featurePermissions)
  ) {
    failures.push(
      'portal FeatureGate permissions must be derived from shared PERMISSIONS',
    );
  }

  if (
    !/import\s*\{[^}]*APP_ROLES[^}]*\}\s*from\s*['"]@brightpath\/shared\/roles['"]/.test(
      roleDefinitions,
    ) ||
    !/export\s+const\s+ROLES\s*=\s*APP_ROLES\s*;/.test(roleDefinitions)
  ) {
    failures.push('portal Role identity must be the shared APP_ROLES object');
  }

  const canonicalRoles = new Set(
    [...sharedRoles.matchAll(/^\s{2}[A-Z][A-Z0-9_]*:\s*['"]([a-z0-9_]+)['"]/gm)]
      .map((match) => match[1]),
  );
  const capabilityRoles = capabilityTables.flatMap((source) =>
    [...source.matchAll(/^\s{2}([a-z][a-z0-9_]*):\s*\{/gm)].map(
      (match) => match[1],
    ),
  );
  const nonCanonicalCapabilities = [
    ...new Set(capabilityRoles.filter((role) => !canonicalRoles.has(role))),
  ].sort();
  if (canonicalRoles.size < 60 || capabilityRoles.length < 50) {
    failures.push(
      'portal capability-role parity scan was vacuous or could not resolve shared roles',
    );
  } else if (nonCanonicalCapabilities.length > 0) {
    failures.push(
      `portal capability tables contain roles absent from shared APP_ROLES: ${nonCanonicalCapabilities.join(', ')}`,
    );
  }

  return failures;
}

export async function checkSharedPortalConsumption(repoRoot = scriptRoot) {
  const failures = await sharedPortalConsumptionFailures(repoRoot);
  if (failures.length > 0) {
    throw new Error(
      `portal is not consuming @brightpath/shared:\n${failures
        .map((failure) => `- ${failure}`)
        .join('\n')}`,
    );
  }

  console.log(
    'PASS: portal consumes @brightpath/shared for authenticated API construction and RBAC',
  );
}

function parseRepoRoot(args) {
  if (args.length === 0) return scriptRoot;
  if (args.length === 2 && args[0] === '--repo-root') return resolve(args[1]);
  throw new Error(
    'usage: node scripts/check-shared-portal-consumption.mjs [--repo-root PATH]',
  );
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  checkSharedPortalConsumption(parseRepoRoot(process.argv.slice(2))).catch(
    (error) => {
      console.error(
        `FAIL: ${error instanceof Error ? error.message : String(error)}`,
      );
      process.exitCode = 1;
    },
  );
}
