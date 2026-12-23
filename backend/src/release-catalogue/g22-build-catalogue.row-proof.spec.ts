import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Preflight G2.2: "the production build fails on missing/duplicate/orphan
 * operations and emits a content-addressed artifact/operation catalogue".
 * BP-RELEASE-OPERATIONS-001: "Build/startup fails closed on a missing,
 * duplicate, unrecognized or cyclic mapping".
 *
 * The REAL last step of `pnpm --filter backend build`
 * (backend/scripts/verify-build-catalogue.js) runs as its own process over a
 * small built artifact whose controllers carry real Nest route decorators.
 * Its exit code is what stops the `&&` build chain. `nest build` itself does
 * not run here, and the receipt hashes the catalogue bytes and the built route
 * ids, not the artifact's files.
 */

const BACKEND = join(__dirname, '..', '..');
const STEP = join(BACKEND, 'scripts', 'verify-build-catalogue.js');

interface Operation {
  id: string;
  surface: string;
  method: string;
  path: string;
}

const HEALTH = 'backend:GET /api/v1/health';
const DRAIN = 'backend:GET /api/v1/internal/jobs/drain';

function http(id: string): Operation {
  const [method, path] = id.slice('backend:'.length).split(' ');
  return { id, surface: 'backend-http', method, path };
}

const BASE: Operation[] = [
  http(HEALTH),
  http(DRAIN),
  {
    id: 'job:GET /api/v1/internal/jobs/drain',
    surface: 'scheduled-job',
    method: 'GET',
    path: '/api/v1/internal/jobs/drain',
  },
];

/** The content address, computed here independently of the step under test. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}
const sha = (text: string) =>
  `sha256:${createHash('sha256').update(text).digest('hex')}`;

const ARTIFACT = `
require('reflect-metadata');
const { Controller, Get } = require('@nestjs/common');
function controller(name, prefix, path) {
  const Class = { [name]: class {} }[name];
  Class.prototype.run = function run() {};
  Get(path)(Class.prototype, 'run', Object.getOwnPropertyDescriptor(Class.prototype, 'run'));
  Controller(prefix)(Class);
  return Class;
}
const controllers = [
  controller('HealthController', 'health', ''),
  controller('JobsController', 'internal/jobs', 'drain'),
];
if (process.env.G22_SHADOW === '1') controllers.push(controller('ShadowController', 'health', ''));
module.exports = { controllers };
`;

describe('G2.2 the production build catalogue step', () => {
  const roots: string[] = [];
  afterAll(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true });
  });

  function build(operations: Operation[], env: Record<string, string> = {}) {
    const root = mkdtempSync(join(tmpdir(), 'brightpath-g22-'));
    roots.push(root);
    mkdirSync(join(root, 'scripts'));
    mkdirSync(join(root, 'dist', 'release-artifact'), { recursive: true });
    copyFileSync(STEP, join(root, 'scripts', 'verify-build-catalogue.js'));
    writeFileSync(
      join(root, 'dist', 'release-artifact', 'release-artifact.entry.js'),
      ARTIFACT,
    );
    const sorted = [...operations].sort((a, b) => (a.id < b.id ? -1 : 1));
    const bytes = JSON.stringify({
      schema: 'brightpath.operation-catalogue.v1',
      digest: sha(canonical(sorted)),
      count: sorted.length,
      operations: sorted,
    });
    writeFileSync(join(root, 'operation-catalogue.json'), bytes);
    const run = spawnSync(
      process.execPath,
      [join(root, 'scripts', 'verify-build-catalogue.js')],
      {
        encoding: 'utf8',
        env: { NODE_PATH: join(BACKEND, 'node_modules'), ...env },
      },
    );
    const receiptPath = join(root, 'dist', 'operation-catalogue.build.json');
    return {
      status: run.status,
      output: `${run.stdout}${run.stderr}`,
      bytes,
      sorted,
      receipt: existsSync(receiptPath)
        ? (JSON.parse(readFileSync(receiptPath, 'utf8')) as Record<
            string,
            unknown
          >)
        : null,
    };
  }

  it('G2.2 BP-RELEASE-OPERATIONS-001 the build catalogue step exits non-zero with no receipt for a missing, duplicate or orphan operation, and writes a content-addressed receipt for a matching build', () => {
    const pkg = JSON.parse(
      readFileSync(join(BACKEND, 'package.json'), 'utf8'),
    ) as { scripts: { build: string } };
    expect(pkg.scripts.build).toMatch(
      /&& node scripts\/verify-build-catalogue\.js$/,
    );

    const good = build(BASE);
    expect(good.output).toContain('PASS: operation catalogue matches');
    expect(good.status).toBe(0);
    expect(good.receipt).toMatchObject({
      catalogue_digest: sha(canonical(good.sorted)),
      catalogue_sha256: sha(good.bytes),
      catalogue_count: BASE.length,
      built_route_count: 2,
      built_route_digest: sha(canonical([HEALTH, DRAIN])),
    });

    const defects: [Operation[], Record<string, string>, string][] = [
      [
        BASE.filter((op) => op.id !== HEALTH),
        {},
        `missing: built route ${HEALTH}`,
      ],
      [
        [...BASE, http('backend:POST /api/v1/health/removed')],
        {},
        'orphan: catalogue operation backend:POST /api/v1/health/removed',
      ],
      [
        [...BASE, http(HEALTH)],
        {},
        `duplicate catalogue operation id: ${HEALTH}`,
      ],
      [BASE, { G22_SHADOW: '1' }, `duplicate built binding ${HEALTH}`],
    ];
    for (const [operations, env, reason] of defects) {
      const bad = build(operations, env);
      expect(bad.output).toContain(reason);
      expect(bad.status).toBe(1);
      expect(bad.receipt).toBeNull();
    }
  }, 60_000);
});
