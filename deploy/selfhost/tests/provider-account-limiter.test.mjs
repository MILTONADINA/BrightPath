// SEC-087: actual pinned provider/Postgres images, isolated project, ports and volumes.
import { mkdtempSync } from '../../../scripts/test-temp-root.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { test } from 'node:test';
import { generateKeyPairSync as generateKeyPairSyncForKeys, randomUUID as randomUUIDForKeys } from 'node:crypto';

/**
 * The self-host auth service now requires a signing key set (generate-secrets.sh): one throwaway ES256 signing
 * key plus the legacy HMAC verifier, generated here for this disposable stack only and never written to disk.
 */
function throwawayJwtKeys(secret) {
  const { privateKey } = generateKeyPairSyncForKeys('ec', { namedCurve: 'prime256v1' });
  const signing = { ...privateKey.export({ format: 'jwk' }), kid: randomUUIDForKeys(), alg: 'ES256', use: 'sig', key_ops: ['sign', 'verify'] };
  const legacy = { kty: 'oct', alg: 'HS256', use: 'sig', key_ops: ['verify'], k: Buffer.from(secret).toString('base64url') };
  return JSON.stringify([signing, legacy]);
}


const backendRequire = createRequire(resolve('backend/package.json'));
const docker = (...args) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    timeout: 180000,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR },
  }).trim();
const sleep = () => new Promise((resolve) => setTimeout(resolve, 200));
async function ready(origin) {
  for (let i = 0; ; i++) {
    if (
      await fetch(`${origin}/auth/v1/health`)
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    assert.ok(i < 100, 'throwaway identity provider did not become ready');
    await sleep();
  }
}

test(
  'SEC-087 real provider isolates backend accounts under identifier-rotating attack',
  { timeout: 240000 },
  async () => {
    const work = mkdtempSync(join(tmpdir(), 'bp-job-sec087-'));
    const project = `bp-job-sec087-${randomUUID()}`;
    const file = join(work, 'compose.json');
    const proxy = join(work, 'Caddyfile');
    const initSql = join(work, 'init.sql');
    const secret = randomBytes(48).toString('base64url');
    const password = randomBytes(24).toString('base64url');
    writeFileSync(initSql, `ALTER USER supabase_auth_admin WITH PASSWORD '${password}';`);
    const stack = JSON.parse(
      docker(
        'compose',
        '--env-file',
        '/dev/null',
        '-f',
        resolve('deploy/selfhost/docker-compose.yml'),
        'config',
        '--format',
        'json'
      )
    );
    writeFileSync(
      proxy,
      `:8000 {
    handle_path /auth/v1/* {
      reverse_proxy auth:9999
    }
  }
  :8080 {
    handle_path /auth/v1/* {
      reverse_proxy auth:9999 {
        header_up X-BP-Client-IP {remote_host}
      }
    }
  }`
    );
    writeFileSync(
      file,
      JSON.stringify({
        services: {
          db: {
            image: stack.services.db.image,
            environment: { POSTGRES_PASSWORD: password, POSTGRES_DB: 'postgres' },
            ports: ['127.0.0.1::5432'],
            volumes: [
              'data:/var/lib/postgresql/data',
              `${initSql}:/docker-entrypoint-initdb.d/init-scripts/99-sec087.sql:ro`,
            ],
            healthcheck: {
              // Do not admit the entrypoint's temporary socket-only init server.
              test: ['CMD', 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'],
              interval: '1s',
              timeout: '3s',
              retries: 60,
            },
          },
          auth: {
            image: stack.services.auth.image,
            depends_on: { db: { condition: 'service_healthy' } },
            environment: {
              ...stack.services.auth.environment,
              API_EXTERNAL_URL: 'https://portal.example.test',
              GOTRUE_SITE_URL: 'https://portal.example.test',
              GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin:${password}@db:5432/postgres`,
              GOTRUE_JWT_SECRET: secret,
              GOTRUE_JWT_KEYS: throwawayJwtKeys(secret),
              GOTRUE_JWT_ISSUER: 'https://portal.example.test/auth/v1',
            },
          },
          'api-gw': {
            image:
              'caddy:2.10.2-alpine@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d',
            ports: ['127.0.0.1::8000', '127.0.0.1::8080'],
            volumes: [`${proxy}:/etc/caddy/Caddyfile:ro`],
          },
        },
        volumes: { data: {} },
        networks: {
          default: {
            ipam: { config: [{ subnet: `10.${randomBytes(1)[0]}.${randomBytes(1)[0]}.0/24` }] },
          },
        },
      })
    );
    const run = (...args) =>
      docker('compose', '--project-name', project, '--env-file', '/dev/null', '-f', file, ...args);
    let pool;
    try {
      run('up', '-d', '--wait', '--wait-timeout', '120');
      const port = (service, number) => run('port', service, String(number)).split(':').at(-1);
      const privateOrigin = `http://127.0.0.1:${port('api-gw', 8000)}`;
      const publicOrigin = `http://127.0.0.1:${port('api-gw', 8080)}`;
      await ready(privateOrigin);
      const serviceKey = backendRequire('jsonwebtoken').sign(
        { role: 'service_role', aud: 'authenticated' },
        secret,
        { expiresIn: 600 }
      );
      const created = await fetch(`${privateOrigin}/auth/v1/admin/users`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'healthy@example.test', password, email_confirm: true }),
      });
      assert.equal(created.status, 200);
      const { id: userId } = await created.json();
      assert.ok(userId);
      backendRequire('ts-node').register({
        project: resolve('backend/tsconfig.json'),
        transpileOnly: true,
      });
      const sourceRequire = createRequire(
        resolve('backend/src/auth/bff-provider-exchange.helper.ts')
      );
      const ts = backendRequire('typescript');
      // Execute the actual pre-fix exchange, not a synthesized provider response.
      const oldSource = execFileSync(
        'git',
        ['show', '6ce6f5b2da:backend/src/auth/bff-provider-exchange.helper.ts'],
        { encoding: 'utf8' }
      );
      const oldExports = {};
      new Function(
        'require',
        'exports',
        ts.transpileModule(oldSource, {
          compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
        }).outputText
      )(sourceRequire, oldExports);
      const { BffProviderExchange } = sourceRequire('./bff-provider-exchange.helper.ts');
      const { providerInternalTransport } = sourceRequire(
        './provider-internal-transport.helper.ts'
      );
      const { PasswordLoginBudget } = sourceRequire(
        '../auth-ceremonies/password-login-budget.helper.ts'
      );
      pool = new (backendRequire('pg').Pool)({
        host: '127.0.0.1',
        port: Number(port('db', 5432)),
        user: 'postgres',
        password,
        database: 'postgres',
        max: 1,
      });
      // Fixture of the budget table only; no application migration is applied.
      await pool.query(`CREATE TABLE public.auth_abuse_budgets (
      budget_key text NOT NULL, scope text NOT NULL, window_start timestamptz NOT NULL,
      expires_at timestamptz NOT NULL, count integer NOT NULL DEFAULT 1,
      PRIMARY KEY (budget_key, window_start))`);
      const db = {
        $queryRaw: async (sql) => (await pool.query(sql.text, sql.values)).rows,
        $executeRaw: async (sql) => (await pool.query(sql.text, sql.values)).rowCount,
      };
      const env = {
        SUPABASE_URL: 'https://portal.example.test',
        SUPABASE_INTERNAL_URL: 'http://api-gw:8000',
        AUTH_CEREMONY_HASH_KEY: randomBytes(32).toString('base64url'),
        AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: '5',
        AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
        AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '60',
        AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '60',
        AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '300',
        AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '60',
      };
      const statuses = [];
      // Only test-host port mapping: the old path really crosses the overwriting
      // proxy; the new path really crosses the internal, non-overwriting gateway.
      const wire = async (input, init) => {
        const url = new URL(String(input));
        const privateRequest = url.origin === env.SUPABASE_INTERNAL_URL;
        assert.ok(privateRequest || url.origin === env.SUPABASE_URL);
        const response = await fetch(
          `${privateRequest ? privateOrigin : publicOrigin}${url.pathname}${url.search}`,
          init
        );
        statuses.push(response.status);
        return response;
      };
      for (const mode of ['OLD', 'NEW']) {
        if (mode === 'NEW') {
          run('restart', 'auth');
          await ready(privateOrigin);
        }
        await pool.query('TRUNCATE public.auth_abuse_budgets');
        const budget = PasswordLoginBudget.fromPrisma(db, env);
        const exchange =
          mode === 'OLD'
            ? new oldExports.BffProviderExchange(
                env.SUPABASE_URL,
                'fixture-public-key',
                10000,
                wire
              )
            : new BffProviderExchange(
                env.SUPABASE_URL,
                'fixture-public-key',
                10000,
                providerInternalTransport(env, wire)
              );
        const healthy = await exchange.password('healthy@example.test', password);
        statuses.length = 0;
        for (let i = 0; i < 60; i++) {
          const email = `made-up-${i}@example.test`;
          await budget.admit(email, `198.51.100.${i + 1}`);
          await assert.rejects(exchange.password(email, 'wrong-password'));
        }
        const first429 = statuses.indexOf(429) + 1;
        statuses.length = 0;
        if (mode === 'OLD') {
          assert.ok(first429 > 0 && first429 <= 60);
          await assert.rejects(exchange.password('healthy@example.test', password));
          await assert.rejects(exchange.refresh(healthy.refreshToken));
          assert.deepEqual(statuses, [429, 429]);
          console.log(
            `SEC087_OLD first_attack_429=${first429} healthy_signin=429 healthy_refresh=429`
          );
        } else {
          assert.equal(first429, 0);
          await exchange.password('healthy@example.test', password);
          await exchange.refresh(healthy.refreshToken, userId);
          assert.deepEqual(statuses, [200, 200]);
          for (let i = 0; i < 5; i++) {
            await budget.admit('target@example.test', '203.0.113.2');
            await assert.rejects(exchange.password('target@example.test', 'wrong-password'));
          }
          const sent = statuses.length;
          await assert.rejects(
            budget.admit('target@example.test', '203.0.113.2'),
            (e) => e.getStatus() === 429
          );
          assert.equal(statuses.length, sent, 'NestJS refusal made no provider request');
          console.log(
            'SEC087_NEW attack_requests=60 healthy_signin=200 healthy_refresh=200 attacked_pair_budget=429'
          );
        }
      }
    } catch (error) {
      console.error(
        run('logs', '--no-color', 'auth', 'api-gw')
          .replaceAll(secret, '[redacted]')
          .replaceAll(password, '[redacted]')
      );
      throw error;
    } finally {
      if (pool) await pool.end();
      run('down', '--volumes', '--remove-orphans');
      assert.equal(
        docker('ps', '-aq', '--filter', `label=com.docker.compose.project=${project}`),
        ''
      );
      assert.equal(
        docker('volume', 'ls', '-q', '--filter', `label=com.docker.compose.project=${project}`),
        ''
      );
      console.log('SEC087_THROWAWAY_CLEANUP containers=0 volumes=0');
    }
  }
);
