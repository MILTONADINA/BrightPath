// Disposable O10 provider projection: no application migrations or environment files.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { URL } from 'node:url';

const require = createRequire(resolve('backend/package.json'));
const yaml = createRequire(require.resolve('@nestjs/swagger'))('js-yaml');
const root = resolve('deploy/selfhost');
const clean = Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'DOCKER_HOST', 'DOCKER_CONTEXT']
  .filter((name) => process.env[name]).map((name) => [name, process.env[name]]));

export function createProviderStack() {
  const project = `bp-job-fb-psess-${process.pid}`;
  const directory = mkdtempSync(join(tmpdir(), `${project}-`));
  // The returned cleanup owns this root, including partial setup failures.
  try {
  const model = yaml.load(readFileSync(join(root, 'docker-compose.yml'), 'utf8'));
  const password = 'test-password-1';
  const secret = 'test-secret-1'.repeat(4);
  const values = { POSTGRES_PASSWORD: password, JWT_SECRET: secret,
    API_EXTERNAL_URL: 'http://localhost:9999', SITE_URL: 'http://localhost:9999' };
  function interpolate(value) {
    if (typeof value === 'string') return value.replace(/\$\{([A-Z_0-9]+)(?::-([^}]*))?\}/g,
      (_, name, fallback) => values[name] ?? fallback ?? '');
    if (Array.isArray(value)) return value.map(interpolate);
    if (value && typeof value === 'object') return Object.fromEntries(
      Object.entries(value).map(([name, child]) => [name, interpolate(child)]));
    return value;
  }
  const db = interpolate(model.services.db);
  // Docker does not publish ports for an internal-only network. Both networks
  // belong exclusively to this disposable project; bind only to loopback.
  db.networks = ['app', 'data'];
  db.ports = ['127.0.0.1::5432'];
  db.volumes = db.volumes.filter((entry) => !entry.includes(':/var/lib/postgresql/data'))
    .map((entry) => entry.startsWith('./') ? join(root, entry) : entry);
  db.volumes.push('proof-data:/var/lib/postgresql/data');
  db.mem_limit = '768m';
  db.shm_size = '128m';
  const auth = interpolate(model.services.auth);
  // Legacy HMAC is used only on this isolated provider, never the backend verifier.
  delete auth.environment.GOTRUE_JWT_KEYS;
  auth.ports = ['127.0.0.1::9999'];
  for (const service of [db, auth]) {
    service.restart = 'no';
    service.logging = { driver: 'none' };
  }
  const config = { name: project, services: { db, auth },
    volumes: { 'proof-data': {}, 'db-config': {} },
    networks: { app: {}, data: { internal: true } } };
  const file = join(directory, 'compose.json');
  writeFileSync(file, JSON.stringify(config), { mode: 0o600 });
  const args = ['compose', '--project-name', project, '--env-file', '/dev/null', '-f', file];
  function docker(label, ...extra) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      // Workers can require a memory admission before EACH nested Docker call;
      // other contributors need no workstation-specific tool installation.
      if (process.env.BP_PROVIDER_MEMORY_GUARD) {
        const memory = spawnSync('python3', [process.env.BP_PROVIDER_MEMORY_GUARD, '--wait', '600'],
          { env: clean, encoding: 'utf8', timeout: 610000 });
        console.log(memory.stdout.trim());
        assert.equal(memory.status, 0, 'memory guard must admit each Docker command');
      }
      const command = label === 'volumes' ? extra : [...args, ...extra];
      const result = spawnSync('nice', ['-n', '10', 'docker', ...command], {
        env: clean, encoding: 'utf8', timeout: 300000,
      });
      console.log(`PROVIDER_DOCKER ${label} attempt=${attempt} exit=${result.status}`);
      // Retain Docker stderr, including the failed first attempt, without container logs.
      console.log(`PROVIDER_DOCKER_STDERR ${label}: ${result.stderr?.trim() || '(empty)'}`);
      if (result.status === 0) return result.stdout.trim();
      if (attempt === 2) throw new Error(`PROVIDER_DOCKER_FAILED ${label}`);
    }
  }
  function serviceToken() {
    const head = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify({ role: 'service_role', iss: 'supabase',
      exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    const input = `${head}.${body}`;
    return `${input}.${createHmac('sha256', secret).update(input).digest('base64url')}`;
  }
  let origin;
  let pool;
  return {
    project,
    async start() {
      docker('up', 'up', '-d', '--wait', '--wait-timeout', '180');
      origin = `http://${docker('port', 'port', 'auth', '9999')}`;
      assert.equal(new URL(origin).hostname, '127.0.0.1');
      assert.equal((await fetch(`${origin}/health`)).status, 200);
      const address = docker('db-port', 'port', 'db', '5432');
      assert.equal(new URL(`http://${address}`).hostname, '127.0.0.1');
      const { Pool } = require('pg');
      pool = new Pool({ host: '127.0.0.1', port: Number(address.split(':')[1]),
        user: 'postgres', password, database: 'postgres', max: 1,
        connectionTimeoutMillis: 1000 });
      console.log('PROVIDER_READY pinned=O10 isolated=true');
    },
    async query(sql) {
      // Only the backend's parameterized provider-owned read is admitted.
      assert.match(sql.text, /^\s*SELECT not_after FROM auth\.sessions/);
      const result = await pool.query(sql.text, sql.values);
      return result.rows;
    },
    verifyAccessToken(value) {
      return require('jsonwebtoken').verify(value, secret, { algorithms: ['HS256'],
        audience: 'authenticated', issuer: auth.environment.GOTRUE_JWT_ISSUER });
    },
    async request(path, body, bearer = serviceToken(), method = 'POST') {
      const response = await fetch(`${origin}${path}`, { method,
        signal: AbortSignal.timeout(5000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bearer}`,
          'X-BP-Client-IP': '192.0.2.1' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const text = await response.text();
      return { status: response.status, data: text ? JSON.parse(text) : null };
    },
    async cleanup() {
      try {
      await pool?.end();
      docker('down', 'down', '--volumes', '--remove-orphans');
      assert.equal(docker('remaining', 'ps', '-aq'), '');
      assert.equal(docker('volumes', 'volume', 'ls', '--filter',
        `label=com.docker.compose.project=${project}`, '--format', '{{.Name}}'), '');
      console.log('PROVIDER_CLEANUP own_containers=0 own_volumes_removed=true');
      } finally {
        rmSync(directory, { recursive: true, force: true });
      }
    },
  };
  } catch (error) {
    rmSync(directory, { recursive: true, force: true });
    throw error;
  }
}
