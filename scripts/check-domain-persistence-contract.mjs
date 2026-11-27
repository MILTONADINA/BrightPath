#!/usr/bin/env node
// INV-VERIFY-038-SHRINK-ONLY: the --write-baseline CLI mutation is proved by
// scripts/check-domain-persistence-contract.test.mjs.
/**
 * INV-TENANCY-029 (reserved): feature 14 persistence-contract gate (US-14.1).
 *
 * Runs the pure checks in backend/src/common/domain-persistence-contract over
 * the real backend/prisma/schema.prisma, the ordered supabase/migrations
 * chain, the backend DTO sources and backend/openapi.json:
 *
 *   FR-001  an intended entity field counts as implemented only when the
 *           Prisma model, ordered migration and DTO/OpenAPI all carry it;
 *           otherwise it is a PROPOSAL (NOT_IN_PRISMA_MODEL, ...).
 *   FR-006  provider-reference / learner-id uniques follow the authority
 *           namespace (merchant account, leaf school).
 *   FR-008  Json columns are registered versioned extensions with validator,
 *           index plan and migration cases; typed state never hides in JSON.
 *   FR-014  tenant_id on tenant-scoped tables, NOT NULL leaf organization_id on
 *           school rows, or a declared closed catalogue class with an owner and
 *           an independently reviewed contract.
 *
 * The TypeScript helpers are the single source of the rules: this script only
 * reads files, transpiles the helpers in memory with the repository's
 * `typescript` package and prints named reasons. It writes nothing except the
 * baseline, and only with --write-baseline.
 *
 * Ratchet: existing debt is recorded in scripts/domain-persistence-contract-
 * baseline.json as exact fingerprints (rule|subject|reason). A new finding
 * fails; a fixed finding whose entry remains also fails (shrink-only). After
 * the first seeding --write-baseline refuses to add entries.
 *
 * Usage:
 *   node scripts/check-domain-persistence-contract.mjs
 *   node scripts/check-domain-persistence-contract.mjs --selftest
 *   node scripts/check-domain-persistence-contract.mjs --write-baseline
 *   node scripts/check-domain-persistence-contract.mjs --json
 *   node scripts/check-domain-persistence-contract.mjs --root <checkout>
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HELPER_DIR = 'backend/src/common/domain-persistence-contract';
const SCHEMA_FILE = 'backend/prisma/schema.prisma';
const MIGRATIONS_DIR = 'supabase/migrations';
const OPENAPI_FILE = 'backend/openapi.json';
const DTO_ROOT = 'backend/src';
const BASELINE_FILE = 'scripts/domain-persistence-contract-baseline.json';
const MIN_MIGRATIONS = 150;
const MIN_PUBLIC_MODELS = 300;

// ------------------------------------------------------------ TS loader

function makeLoader(root) {
  const cache = new Map();
  const helperRoot = resolve(root, 'backend/src/common');
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const source = readFileSync(file, 'utf8');
    const output = ts.transpileModule(source, {
      fileName: file,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;
    const module = { exports: {} };
    cache.set(file, module);
    const localRequire = (specifier) => {
      if (!specifier.startsWith('.')) {
        throw new Error(
          `${relative(root, file)} imports '${specifier}': the contract helpers must stay dependency-free`,
        );
      }
      const base = resolve(dirname(file), specifier);
      const candidate = [`${base}.ts`, join(base, 'index.ts')].find((p) => existsSync(p));
      if (!candidate || !candidate.startsWith(helperRoot + sep)) {
        throw new Error(`cannot resolve '${specifier}' from ${relative(root, file)}`);
      }
      return load(candidate);
    };
    new Function('exports', 'require', 'module', '__filename', '__dirname', output)(
      module.exports,
      localRequire,
      module,
      file,
      dirname(file),
    );
    return module.exports;
  }
  return (relativePath) => load(resolve(root, relativePath));
}

// ------------------------------------------------------------- repo input

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (name === 'node_modules' || name.startsWith('.')) continue;
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function isDtoSource(path) {
  if (!path.endsWith('.ts') || /\.(spec|test)\.ts$/.test(path)) return false;
  return path.endsWith('.dto.ts') || path.split(sep).includes('dto');
}

function readRepoInputs(root) {
  const migrationsDir = resolve(root, MIGRATIONS_DIR);
  const migrations = readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => ({ name, text: readFileSync(join(migrationsDir, name), 'utf8') }));
  if (migrations.length < MIN_MIGRATIONS) {
    throw new Error(`only ${migrations.length} migrations found (< ${MIN_MIGRATIONS}): wrong root?`);
  }
  const dtoSources = walk(resolve(root, DTO_ROOT), [])
    .filter(isDtoSource)
    .map((file) => readFileSync(file, 'utf8'));
  const openapiPath = resolve(root, OPENAPI_FILE);
  return {
    schemaPrisma: readFileSync(resolve(root, SCHEMA_FILE), 'utf8'),
    migrations,
    dtoSources,
    openapi: existsSync(openapiPath) ? JSON.parse(readFileSync(openapiPath, 'utf8')) : undefined,
    evidence: { fileExists: (p) => existsSync(resolve(root, p)) },
  };
}

// --------------------------------------------------------------- selftest

const FIXTURE_SCHEMA = `
model fixture_entities {
  id        String @id @db.Uuid
  tenant_id String @db.Uuid
  organization_id String @db.Uuid
  name      String
  @@schema("public")
}
model fixture_unscoped {
  id   String @id @db.Uuid
  name String
  @@schema("public")
}
model fixture_json_status {
  id              String @id @db.Uuid
  tenant_id       String @db.Uuid
  organization_id String @db.Uuid
  immunization_status Json?
  @@schema("public")
}
model fixture_payments {
  id                String @id @db.Uuid
  tenant_id         String @db.Uuid
  organization_id   String @db.Uuid
  payment_reference String?
  @@unique([tenant_id, payment_reference])
  @@schema("public")
}
`;

const FIXTURE_MIGRATION = {
  name: '20990101000000_fixture.sql',
  text: `CREATE TABLE public.fixture_entities (id uuid PRIMARY KEY, tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL, name text NOT NULL, CONSTRAINT k UNIQUE (name));`,
};

const FIXTURE_DTO = `export class FixtureEntityView {
  @ApiProperty({ description: 'x' })
  name!: string;
}`;

function selftest(loadHelper) {
  const gate = loadHelper(`${HELPER_DIR}/contract-gate.helper.ts`);
  const findings = gate.runDomainPersistenceContract({
    schemaPrisma: FIXTURE_SCHEMA,
    migrations: [FIXTURE_MIGRATION],
    dtoSources: [FIXTURE_DTO],
    evidence: { fileExists: () => false },
    jsonRegistry: [],
    intendedEntities: [
      {
        spec: 'fixture',
        entity: 'fixture_entities',
        fields: ['name', 'illustrative_nickname'],
        dtoClasses: ['FixtureEntityView'],
      },
    ],
  });
  const has = (rule, subject, reason) =>
    findings.some((f) => f.rule === rule && f.subject === subject && f.reason === reason);
  const expectations = [
    ['FR-001', 'fixture_entities.illustrative_nickname', 'NOT_IN_PRISMA_MODEL'],
    ['FR-001', 'fixture_entities.illustrative_nickname', 'NOT_IN_ORDERED_MIGRATION'],
    ['FR-001', 'fixture_entities.illustrative_nickname', 'NOT_IN_DTO_OPENAPI'],
    ['FR-014', 'fixture_unscoped', 'MISSING_TENANT_WITHOUT_CLOSED_CLASS'],
    ['FR-008', 'fixture_json_status.immunization_status', 'TYPED_STATE_IN_UNREGISTERED_JSON'],
    [
      'FR-006',
      'fixture_payments.unique(tenant_id,payment_reference)',
      'PROVIDER_REFERENCE_NOT_SCOPED_TO_MERCHANT_ACCOUNT',
    ],
  ];
  const failures = expectations.filter(([rule, subject, reason]) => !has(rule, subject, reason));
  if (findings.some((f) => f.subject === 'fixture_entities.name')) {
    failures.push(['FR-001', 'fixture_entities.name', 'implemented field reported']);
  }
  const findingsLib = loadHelper(`${HELPER_DIR}/contract-findings.helper.ts`);
  const seeded = { version: 1, seeded: true, entries: findings.map(findingsLib.fingerprint) };
  if (!findingsLib.compareWithBaseline(findings, seeded).ok) {
    failures.push(['ratchet', 'baseline', 'recorded debt not accepted']);
  }
  if (findingsLib.compareWithBaseline(findings, { ...seeded, entries: seeded.entries.slice(1) }).ok) {
    failures.push(['ratchet', 'baseline', 'unrecorded finding accepted']);
  }
  if (findingsLib.compareWithBaseline(findings.slice(1), seeded).ok) {
    failures.push(['ratchet', 'baseline', 'stale entry accepted']);
  }
  if (failures.length > 0) {
    for (const failure of failures) console.error(`selftest FAIL: ${failure.join(' ')}`);
    return 1;
  }
  console.log(`selftest OK: ${expectations.length} named rejections and the shrink-only ratchet hold`);
  return 0;
}

// ------------------------------------------------------------------- main

function main(argv) {
  const rootFlag = argv.indexOf('--root');
  const root = rootFlag === -1 ? SCRIPT_ROOT : resolve(argv[rootFlag + 1]);
  const loadHelper = makeLoader(root);
  if (argv.includes('--selftest')) return selftest(loadHelper);

  const gate = loadHelper(`${HELPER_DIR}/contract-gate.helper.ts`);
  const findingsLib = loadHelper(`${HELPER_DIR}/contract-findings.helper.ts`);
  const parser = loadHelper(`${HELPER_DIR}/prisma-schema-parser.helper.ts`);
  const inputs = readRepoInputs(root);
  const publicModels = parser
    .parsePrismaModels(inputs.schemaPrisma)
    .filter((m) => (m.schema ?? 'public') === 'public');
  if (publicModels.length < MIN_PUBLIC_MODELS) {
    console.error(`only ${publicModels.length} public Prisma models parsed (< ${MIN_PUBLIC_MODELS}): parser broken?`);
    return 1;
  }
  const findings = gate.runDomainPersistenceContract(inputs);
  const baselinePath = resolve(root, BASELINE_FILE);
  const baseline = findingsLib.parseBaseline(JSON.parse(readFileSync(baselinePath, 'utf8')));

  if (argv.includes('--write-baseline')) {
    const decision = findingsLib.nextBaseline(findings, baseline);
    if (!decision.allowed) {
      console.error(`refused (${decision.reason}): fix these instead of recording them:`);
      for (const entry of decision.added) console.error(`  ${entry}`);
      return 1;
    }
    writeFileSync(baselinePath, `${JSON.stringify(decision.baseline, null, 2)}\n`);
    console.log(`baseline written: ${decision.baseline.entries.length} recorded entries`);
    return 0;
  }

  const comparison = findingsLib.compareWithBaseline(findings, baseline);
  if (argv.includes('--json')) {
    console.log(JSON.stringify({ findings, ...comparison }, null, 2));
  } else {
    const byRule = {};
    for (const f of findings) byRule[f.rule] = (byRule[f.rule] ?? 0) + 1;
    console.log(
      `domain persistence contract: ${findings.length} findings (${Object.entries(byRule)
        .map(([rule, n]) => `${rule}=${n}`)
        .join(', ') || 'none'}); ${comparison.carried.length} recorded debt`,
    );
    for (const f of comparison.added) console.error(`NEW   ${gate.formatFinding(f)}`);
    for (const entry of comparison.stale) {
      console.error(`STALE ${entry} - fixed; delete the baseline entry (shrink-only)`);
    }
  }
  if (!baseline.seeded) {
    console.error(
      `baseline ${BASELINE_FILE} is not seeded: run --write-baseline once on the integrated tree`,
    );
  }
  return comparison.ok ? 0 : 1;
}

process.exitCode = main(process.argv.slice(2));
