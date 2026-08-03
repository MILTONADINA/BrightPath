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
  const [portalManifest, sharedManifest, apiClient, roleBridge] =
    await Promise.all([
      readJson(resolve(portalRoot, 'package.json')),
      readJson(resolve(sharedRoot, 'package.json')),
      readFile(resolve(portalRoot, 'src/lib/api/backend-api-client.ts'), 'utf8'),
      readFile(resolve(portalRoot, 'src/lib/rbac-constants.ts'), 'utf8'),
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
