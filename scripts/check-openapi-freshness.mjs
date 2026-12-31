#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { constants } from 'node:fs';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, dirname, relative, resolve } from 'node:path';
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

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

/** Each `{name}` of a path key that an operation under it never declares. */
function undeclaredPathParameters(spec) {
  const document = JSON.parse(spec);
  const resolved = (parameter) =>
    parameter.$ref
      ? (document.components?.parameters?.[parameter.$ref.split('/').pop()] ?? {})
      : parameter;
  return Object.entries(document.paths ?? {}).flatMap(([path, item]) =>
    HTTP_METHODS.filter((method) => item[method]).flatMap((method) => {
      const declared = new Set(
        [...(item.parameters ?? []), ...(item[method].parameters ?? [])]
          .map(resolved)
          .filter((parameter) => parameter.in === 'path')
          .map((parameter) => parameter.name),
      );
      return [...path.matchAll(/\{([^}]+)\}/g)]
        .filter(([, name]) => !declared.has(name))
        .map(([placeholder]) => `${method.toUpperCase()} ${path}: ${placeholder}`);
    }),
  );
}

export async function checkOpenapiFreshness(repoRoot = scriptRoot) {
  const backendRoot = resolve(repoRoot, 'backend');
  const trackedSpec = resolve(backendRoot, 'openapi.json');
  const nestExecutable = resolve(backendRoot, 'node_modules/.bin/nest');

  await access(trackedSpec, constants.R_OK);
  await access(nestExecutable, constants.X_OK);

  // Build outside the repository. The canonical verifier fingerprints every
  // non-ignored backend input while this gate can run concurrently; even a
  // short-lived scratch tsconfig under backend/ is therefore a source writer.
  // Nest still runs from backendRoot and resolves backend/node_modules there.
  const exportRoot = await mkdtemp(
    resolve(tmpdir(), 'brightpath-openapi-freshness-'),
  );
  try {
    const compiledRoot = resolve(exportRoot, 'dist');
    const compiledEntry = resolve(compiledRoot, 'main.js');
    const temporaryTsconfig = resolve(exportRoot, 'tsconfig.build.json');
    await writeFile(
      temporaryTsconfig,
      `${JSON.stringify(
        {
          extends: resolve(backendRoot, 'tsconfig.build.json'),
          compilerOptions: {
            outDir: compiledRoot,
            rootDir: resolve(backendRoot, 'src'),
            incremental: false,
          },
          include: [resolve(backendRoot, 'src/**/*.ts')],
          // No `exclude` here: an own `exclude` REPLACES the inherited one, which
          // pulled test fixtures (jest globals) into the production export build.
          // tsconfig.build.json's list is inherited and resolved from its own dir.
        },
        null,
        2,
      )}\n`,
    );

    // The full-program build exhausts Node's default old-space heap (~2 GB)
    // on the self-hosted runner. Raise it for this child process only; the
    // parent gate and the emitted-graph export keep their own limits.
    run(
      nestExecutable,
      ['build', '--path', relative(backendRoot, temporaryTsconfig)],
      {
        cwd: backendRoot,
        env: {
          ...process.env,
          // Node applies the LAST --max-old-space-size it sees, so the 12 GB
          // floor goes after any inherited NODE_OPTIONS and cannot be lowered.
          // The all-features backend (97 feature specs) exhausts 6 GB.
          NODE_OPTIONS: [
            process.env.NODE_OPTIONS,
            '--max-old-space-size=12288',
          ]
            .filter(Boolean)
            .join(' '),
        },
      },
    );
    await access(compiledEntry, constants.R_OK);

    run(process.execPath, [compiledEntry], {
      cwd: exportRoot,
      env: {
        ...process.env,
        // The emitted graph deliberately lives outside backend/ so it cannot
        // perturb the canonical verifier's source fingerprint. Node resolves
        // bare runtime dependencies relative to the emitted entry, however,
        // so bind the isolated build back to the exact installed dependency
        // tree instead of letting a temp-directory ancestor decide resolution.
        NODE_PATH: [
          resolve(backendRoot, 'node_modules'),
          process.env.NODE_PATH,
        ]
          .filter(Boolean)
          .join(delimiter),
        SWAGGER_EXPORT: 'true',
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'openapi-export-placeholder',
        SUPABASE_JWT_SECRET: 'openapi-export-placeholder-secret-32-characters',
        ENCRYPTION_KEY: 'openapi-export-placeholder-key-32-characters',
        EVENT_FEED_CURSOR_SECRET: 'openapi-export-placeholder-cursor-secret-32ch',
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

    const undeclared = undeclaredPathParameters(tracked);
    if (undeclared.length > 0) {
      throw new Error(
        'backend/openapi.json has path parameters with no in:path declaration ' +
          '(add @ApiParam or a typed @Param):\n  ' +
          undeclared.join('\n  '),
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
