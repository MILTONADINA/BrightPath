#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { constants } from 'node:fs';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function run(command, args, options) {
  const result = spawnSync(command, args, {
    ...options,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = [result.stdout, result.stderr]
      .filter(Boolean)
      .join('\n')
      .trim();
    throw new Error(
      `${command} ${args.join(' ')} failed with exit ${result.status}` +
        (detail ? `:\n${detail}` : ''),
    );
  }
}

function firstDifference(tracked, generated) {
  const trackedLines = tracked.split('\n');
  const generatedLines = generated.split('\n');
  const limit = Math.max(trackedLines.length, generatedLines.length);

  for (let index = 0; index < limit; index += 1) {
    if (trackedLines[index] !== generatedLines[index]) {
      return [
        `First difference at line ${index + 1}:`,
        `  tracked:   ${trackedLines[index] ?? '<end of file>'}`,
        `  generated: ${generatedLines[index] ?? '<end of file>'}`,
      ].join('\n');
    }
  }

  return 'Generated and tracked byte lengths differ.';
}

export async function checkOpenapiFreshness(repoRoot = scriptRoot) {
  const backendRoot = resolve(repoRoot, 'backend');
  const trackedSpec = resolve(backendRoot, 'openapi.json');
  const nestExecutable = resolve(backendRoot, 'node_modules/.bin/nest');
  const compiledEntry = resolve(backendRoot, 'dist/main.js');

  await access(trackedSpec, constants.R_OK);
  await access(nestExecutable, constants.X_OK);

  const exportRoot = await mkdtemp(
    resolve(tmpdir(), 'brightpath-openapi-freshness-'),
  );
  try {
    run(nestExecutable, ['build'], { cwd: backendRoot });
    await access(compiledEntry, constants.R_OK);

    run(process.execPath, [compiledEntry], {
      cwd: exportRoot,
      env: {
        ...process.env,
        SWAGGER_EXPORT: 'true',
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'openapi-export-placeholder',
        SUPABASE_JWT_SECRET: 'openapi-export-placeholder-secret-32-characters',
        ENCRYPTION_KEY: 'openapi-export-placeholder-key-32-characters',
        FRONTEND_URL: 'http://localhost:8080',
        API_PUBLIC_URL: 'https://brightpath-backend-delta.vercel.app',
      },
    });

    const generatedSpec = resolve(exportRoot, 'openapi.json');
    await access(generatedSpec, constants.R_OK);
    const [tracked, generated] = await Promise.all([
      readFile(trackedSpec, 'utf8'),
      readFile(generatedSpec, 'utf8'),
    ]);

    if (tracked !== generated) {
      throw new Error(
        'backend/openapi.json is stale. Run: cd backend && npm run swagger:export\n' +
          firstDifference(tracked, generated),
      );
    }

    console.log(
      'PASS: backend/openapi.json exactly matches a fresh deterministic export',
    );
  } finally {
    await rm(exportRoot, { recursive: true, force: true });
  }
}

function parseRepoRoot(args) {
  if (args.length === 0) return scriptRoot;
  if (args.length === 2 && args[0] === '--repo-root') return resolve(args[1]);
  throw new Error(
    'usage: node scripts/check-openapi-freshness.mjs [--repo-root PATH]',
  );
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  checkOpenapiFreshness(parseRepoRoot(process.argv.slice(2))).catch((error) => {
    console.error(`FAIL: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
