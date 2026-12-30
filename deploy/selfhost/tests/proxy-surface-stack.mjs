// Disposable real GoTrue/Postgres and actual public Caddy tables; never a shared stack.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

const require = createRequire(resolve('backend/package.json'));
const yaml = createRequire(require.resolve('@nestjs/swagger'))('js-yaml');
const root = resolve('deploy/selfhost');
const model = yaml.load(readFileSync(join(root, 'docker-compose.yml'), 'utf8'));
const docker = (...args) => execFileSync('docker', args, {
  encoding: 'utf8', timeout: 180000, stdio: ['ignore', 'pipe', 'pipe'],
  env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR },
}).trim();

export const portalOrigin = 'https://portal.example.test';
export async function createSurfaceStack() {
  const work = mkdtempSync(join(tmpdir(), 'bp-job-proxy-surface-'));
  // The returned cleanup owns this root; partial setup retains no credential files.
  try {
  const project = `bp-job-proxy-surface-${randomUUID()}`;
  const file = join(work, 'compose.json');
  const password = 'test-password-1';
  const secret = 'test-secret-1-test-secret-1-test-secret-1';
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const signing = { ...privateKey.export({ format: 'jwk' }), kid: 'test-key-1', alg: 'ES256', use: 'sig', key_ops: ['sign', 'verify'] };
  const legacy = { kty: 'oct', alg: 'HS256', use: 'sig', key_ops: ['verify'], k: Buffer.from(secret).toString('base64url') };
  writeFileSync(join(work, 'init.sql'), `ALTER USER supabase_auth_admin WITH PASSWORD '${password}';`);
  writeFileSync(join(work, 'Gateway'), `{
 admin off
 auto_https off
}
:8000 {
 handle_path /auth/v1/* {
  reverse_proxy auth:9999
 }
 handle {
  header Access-Control-Allow-Origin "*"
  header Access-Control-Allow-Credentials true
  respond "storage-provider" 200
 }
}
`);
  const services = {
    db: {
      image: model.services.db.image,
      environment: { POSTGRES_PASSWORD: password, POSTGRES_DB: 'postgres' },
      volumes: ['data:/var/lib/postgresql/data', `${work}/init.sql:/docker-entrypoint-initdb.d/init-scripts/99-surface.sql:ro`],
      // The entrypoint's temporary server accepts sockets before init scripts finish.
      // Auth needs the final TCP listener, not that temporary socket-only server.
      healthcheck: { test: ['CMD', 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'], interval: '1s', timeout: '3s', retries: 60 },
    },
    auth: {
      image: model.services.auth.image,
      depends_on: { db: { condition: 'service_healthy' } },
      environment: {
        ...model.services.auth.environment,
        API_EXTERNAL_URL: portalOrigin, GOTRUE_SITE_URL: portalOrigin,
        GOTRUE_URI_ALLOW_LIST: '', GOTRUE_SMTP_HOST: '', GOTRUE_SMTP_USER: '', GOTRUE_SMTP_PASS: '',
        GOTRUE_SMTP_ADMIN_EMAIL: 'noreply@example.test', GOTRUE_SMTP_PORT: '587',
        GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true', GOTRUE_EXTERNAL_PHONE_ENABLED: 'false',
        GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin:${password}@db:5432/postgres`,
        GOTRUE_JWT_SECRET: secret, GOTRUE_JWT_KEYS: JSON.stringify([signing, legacy]),
        GOTRUE_JWT_ISSUER: `${portalOrigin}/auth/v1`,
      },
    },
    'api-gw': { image: model.services.caddy.image, ports: ['127.0.0.1::8000'], volumes: [`${work}/Gateway:/etc/caddy/Caddyfile:ro`] },
  };
  // On the vulnerable base no guard exists. Do not synthesize the fix in the test.
  const guard = join(root, 'provider-edge/server.mjs');
  if (existsSync(guard)) {
    services['provider-edge'] = {
      ...model.services['provider-edge'],
      image: `${project}-edge`, build: { context: join(root, 'provider-edge') },
      networks: ['default'], depends_on: { 'api-gw': { condition: 'service_started' } },
      volumes: ['budgets:/state'],
    };
  }
  for (const [name, path] of [['production', 'Caddyfile'], ['staging', 'staging/Caddyfile.staging']]) {
    const source = readFileSync(join(root, path), 'utf8')
      .replace('https://bp-staging.localhost:18443 {', ':8080 {')
      .replace(/^\s*tls \/etc\/caddy\/certs\/leaf.crt \/etc\/caddy\/certs\/leaf.key\s*$/m, '');
    writeFileSync(join(work, name), source);
    services[name] = {
      image: model.services.caddy.image, ports: ['127.0.0.1::8080'],
      environment: { BP_PORTAL_ORIGIN: portalOrigin },
      volumes: [`${work}/${name}:/etc/caddy/Caddyfile:ro`],
    };
  }
  const invalidSettings = [['cors-wildcard', '*'], ['cors-null', 'null'], ['cors-unconfigured', '']];
  for (const [name, setting] of invalidSettings) {
    services[name] = { ...services.production, environment: { BP_PORTAL_ORIGIN: setting } };
  }
  writeFileSync(file, JSON.stringify({ services, volumes: { data: {}, budgets: {} } }));
  const run = (...args) => docker('compose', '--project-name', project, '--env-file', '/dev/null', '-f', file, ...args);
  const cleanup = () => {
    try {
    run('down', '--volumes', '--remove-orphans');
    assert.equal(docker('ps', '-aq', '--filter', `label=com.docker.compose.project=${project}`), '');
    assert.equal(docker('volume', 'ls', '-q', '--filter', `label=com.docker.compose.project=${project}`), '');
    console.log('SURFACE_CLEANUP containers=0 volumes=0');
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  };
  try {
    run('up', '-d', '--build', '--wait', '--wait-timeout', '120');
    const origin = (name, port) => `http://${run('port', name, String(port))}`;
    const gateway = origin('api-gw', 8000);
    let ready = false;
    for (let i = 0; i < 100; i++) {
      ready = await fetch(`${gateway}/auth/v1/health`).then((r) => r.ok).catch(() => false);
      if (ready) break;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    assert.ok(ready, 'isolated GoTrue did not become ready');
    const serviceKey = require('jsonwebtoken').sign({ role: 'service_role', aud: 'authenticated' }, secret, { expiresIn: 600 });
    const seed = async (email) => {
      const headers = { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' };
      const response = await fetch(`${gateway}/auth/v1/admin/users`, {
        method: 'POST', headers, body: JSON.stringify({ email, password, email_confirm: true }),
      });
      assert.equal(response.status, 200, 'synthetic account creation');
      const { id } = await response.json();
      const readback = await fetch(`${gateway}/auth/v1/admin/users/${id}`, { headers });
      assert.equal(readback.status, 200);
      assert.equal((await readback.json()).id, id);
    };
    return {
      origins: ['production', 'staging'].map((name) => [name, origin(name, 8080)]),
      invalidOrigins: invalidSettings.map(([name]) => [name, origin(name, 8080)]),
      seed, password, cleanup, run,
    };
  } catch (error) {
    try {
    const logs = run('logs', '--no-color', 'auth');
    for (const line of logs.split('\n').filter((line) => line.includes('fatal'))) {
      console.error(line.replaceAll(password, '[redacted]').replaceAll(secret, '[redacted]'));
    }
    } finally {
    cleanup();
    }
    throw error;
  }
  } catch (error) {
    rmSync(work, { recursive: true, force: true });
    throw error;
  }
}
