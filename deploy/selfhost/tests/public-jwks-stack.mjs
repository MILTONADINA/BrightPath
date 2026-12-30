// P5b disposable provider core. No application migrations, SQL writes or secret-file reads.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHmac, generateKeyPairSync, randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:https';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve('deploy/selfhost');
const backendRequire = createRequire(resolve('backend/package.json'));
const yaml = createRequire(backendRequire.resolve('@nestjs/swagger'))('js-yaml');
const clean = Object.fromEntries(
  ['PATH', 'HOME', 'TMPDIR', 'DOCKER_HOST', 'DOCKER_CONTEXT']
    .filter((name) => process.env[name])
    .map((name) => [name, process.env[name]])
);

export function command(label, bin, args, options = {}) {
  const result = spawnSync(bin, args, {
    env: clean,
    encoding: 'utf8',
    timeout: 600000,
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  console.log(`P5B_COMMAND action=${label} exit_code=${result.status ?? 1}`);
  if (result.status !== 0)
    throw new Error(`P5B_COMMAND_FAILED:${label}:exit_code=${result.status ?? 1}`);
  return result.stdout;
}

export async function createStack() {
  const directory = mkdtempSync(join(tmpdir(), 'bp-job-p5b-'));
  // The returned cleanup owns this root, including partial setup failures.
  try {
  const project = `bp-job-p5b-${randomBytes(6).toString('hex')}`;
  const image = `${project}:candidate`;
  const put = (name, data) => writeFileSync(join(directory, name), data, { mode: 0o600 });
  const listener = createServer();
  await new Promise((ok, no) => {
    listener.once('error', no);
    listener.listen(0, '127.0.0.1', ok);
  });
  const proxyPort = listener.address().port;
  await new Promise((ok) => listener.close(ok));
  assert.ok(proxyPort > 20000 && proxyPort !== 19443);
  const origin = `https://bp-job-p5b.localhost:${proxyPort}`;
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const kid = randomBytes(16).toString('hex');
  const signingKey = {
    ...privateKey.export({ format: 'jwk' }),
    kid,
    alg: 'ES256',
    use: 'sig',
    key_ops: ['sign', 'verify'],
  };
  const publicKeyJwk = {
    ...publicKey.export({ format: 'jwk' }),
    kid,
    alg: 'ES256',
    use: 'sig',
    key_ops: ['verify'],
  };
  const secret = randomBytes(32).toString('hex');
  const hmac = {
    kty: 'oct',
    k: Buffer.from(secret).toString('base64url'),
    alg: 'HS256',
    use: 'sig',
    key_ops: ['verify'],
  };
  function serviceToken(role) {
    const head = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(
      JSON.stringify({
        role,
        iss: 'supabase',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    ).toString('base64url');
    const message = `${head}.${body}`;
    return `${message}.${createHmac('sha256', secret).update(message).digest('base64url')}`;
  }
  const values = {
    POSTGRES_PASSWORD: randomBytes(32).toString('base64url'),
    JWT_SECRET: secret,
    JWT_KEYS: JSON.stringify([signingKey, hmac]),
    JWT_JWKS: JSON.stringify({ keys: [publicKeyJwk, hmac] }),
    ANON_KEY: serviceToken('anon'),
    SERVICE_ROLE_KEY: serviceToken('service_role'),
    API_EXTERNAL_URL: origin,
    SUPABASE_PUBLIC_URL: origin,
    SITE_URL: origin,
    FRONTEND_URL: origin,
    API_PUBLIC_URL: origin,
    STORAGE_DATA_VOLUME: 'storage-data',
  };
  // Parse source, not `compose config`: never inspect an environment file or container.
  function interpolate(value) {
    if (typeof value === 'string')
      return value.replace(
        /\$\{([A-Z_0-9]+)(?::-([^}]*))?\}/g,
        (_, name, fallback) => values[name] ?? fallback ?? ''
      );
    if (Array.isArray(value)) return value.map(interpolate);
    if (value && typeof value === 'object')
      return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [key, interpolate(child)])
      );
    return value;
  }
  const config = interpolate(yaml.load(readFileSync(join(root, 'docker-compose.yml'), 'utf8')));
  config.name = project;
  delete config['x-logging'];
  for (const name of Object.keys(config.services))
    if (!['db', 'auth', 'rest', 'storage', 'api-gw', 'backend', 'caddy', 'provider-edge'].includes(name))
      delete config.services[name];
  config.volumes = Object.fromEntries(
    ['db-data', 'db-config', 'storage-data', 'provider-edge-budgets'].map((name) => [name, { name: `${project}_${name}` }])
  );
  for (const [name, network] of Object.entries(config.networks))
    config.networks[name] = { ...network, name: `${project}_${name}` };
  for (const service of Object.values(config.services)) {
    service.restart = 'no';
    service.logging = { driver: 'none' };
    service.environment = Object.fromEntries(
      Object.entries(service.environment ?? {}).filter(([, value]) => value !== null)
    );
    service.volumes = (service.volumes ?? []).map((entry) =>
      entry.startsWith('./') ? join(root, entry) : entry
    );
  }
  config.services.db.volumes = config.services.db.volumes.filter(
    (entry) => !entry.includes(':/var/lib/postgresql/data')
  );
  config.services.db.volumes.push('db-data:/var/lib/postgresql/data');
  config.services['api-gw'].ports = ['127.0.0.1::8000'];
  config.services['provider-edge'].build = { context: join(root, 'provider-edge') };
  config.services.storage.volumes = ['storage-data:/var/lib/storage'];
  mkdirSync(join(directory, 'certs'), { mode: 0o700 });
  mkdirSync(join(directory, 'portal-dist'), { mode: 0o700 });
  command('practice-tls', 'openssl', [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    join(directory, 'certs/leaf.key'),
    '-out',
    join(directory, 'certs/leaf.crt'),
    '-days',
    '1',
    '-subj',
    '/CN=bp-job-p5b.localhost',
    '-addext',
    'subjectAltName=DNS:bp-job-p5b.localhost,IP:127.0.0.1',
  ]);
  put(
    'Caddyfile',
    readFileSync(join(root, 'Caddyfile'), 'utf8').replace(
      ':8080 {',
      `:${proxyPort} {\n tls /run/certs/leaf.crt /run/certs/leaf.key`
    )
  );
  const caddy = config.services.caddy;
  delete caddy.depends_on;
  caddy.ports = [`127.0.0.1:${proxyPort}:${proxyPort}`];
  caddy.networks = { app: { aliases: ['bp-job-p5b.localhost'] }, edge: {} };
  caddy.volumes = [
    `${directory}/Caddyfile:/etc/caddy/Caddyfile:ro`,
    `${directory}/certs:/run/certs:ro`,
    `${directory}/portal-dist:/srv/portal:ro`,
  ];
  const backend = config.services.backend;
  backend.image = image;
  delete backend.build;
  backend.volumes = [`${directory}/certs/leaf.crt:/run/p5b-ca.pem:ro`];
  Object.assign(backend.environment, {
    NODE_EXTRA_CA_CERTS: '/run/p5b-ca.pem',
    AUTH_JWKS_VALIDATION: 'enforce',
  });
  put('compose.json', JSON.stringify(config));
  const compose = [
    'compose',
    '--project-name',
    project,
    '--env-file',
    '/dev/null',
    '-f',
    join(directory, 'compose.json'),
  ];
  const dc = (label, ...args) => command(label, 'docker', [...compose, ...args]);
  const dcInput = (label, input, ...args) =>
    command(label, 'docker', [...compose, ...args], { input });
  const ca = readFileSync(join(directory, 'certs/leaf.crt'));
  function publicRequest(path, { method = 'GET', headers = {}, body } = {}) {
    return new Promise((ok, no) => {
      const req = request(
        {
          hostname: '127.0.0.1',
          servername: 'bp-job-p5b.localhost',
          port: proxyPort,
          ca,
          path,
          method,
          headers: { Host: new URL(origin).host, ...headers },
        },
        (res) => {
          let bytes = '';
          res.on('data', (chunk) => {
            bytes += chunk;
          });
          res.on('end', () => ok({ status: res.statusCode, headers: res.headers, text: bytes }));
        }
      );
      req.on('error', no);
      req.setTimeout(10000, () => req.destroy(new Error('P5B_HTTP_TIMEOUT')));
      req.end(body);
    });
  }
  return {
    project,
    directory,
    origin,
    image,
    dc,
    dcInput,
    publicRequest,
    values,
    async start() {
      console.log(`P5B_SCOPE project=${project} public=127.0.0.1:${proxyPort} secret_output=false`);
      command('build', 'nice', [
        '-n',
        '10',
        'docker',
        'build',
        '--tag',
        image,
        '--file',
        'backend/Dockerfile.selfhost',
        'backend',
      ]);
      dc(
        'core',
        'up',
        '-d',
        '--wait',
        '--wait-timeout',
        '240',
        'db',
        'auth',
        'rest',
        'storage',
        'api-gw',
        'provider-edge',
        'caddy'
      );
      // Transport readiness only; no substituted provider response.
      for (let attempt = 0; attempt < 50; attempt++) {
        try {
          await publicRequest('/auth/v1/settings');
          return;
        } catch {
          /* bounded startup */
        }
        await new Promise((ok) => setTimeout(ok, 200));
      }
      throw new Error('P5B_PUBLIC_PROXY_UNAVAILABLE');
    },
    cleanup() {
      try {
      dc('down', 'down', '--volumes', '--remove-orphans');
      for (const [kind, args] of [
        ['containers', ['ps', '-aq']],
        ['volumes', ['volume', 'ls', '-q']],
        ['networks', ['network', 'ls', '-q']],
      ]) {
        const remaining = command(`cleanup-${kind}`, 'docker', [
          ...args,
          '--filter',
          `label=com.docker.compose.project=${project}`,
        ]).trim();
        assert.equal(remaining, '', `own ${kind} remain`);
        console.log(`P5B_CLEANUP ${kind}=0`);
      }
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
