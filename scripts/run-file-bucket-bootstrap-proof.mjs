#!/usr/bin/env node
// INV-STORAGE-030: owns exactly one random throwaway Compose project. No .env,
// application migrations, existing-stack credentials, or existing volumes used.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repositoryRoot } from './file-bucket-plan.mjs';

const project = `bp-job-buckets-${randomUUID()}`;
const secret = randomBytes(32).toString('hex');
function jwt(role) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ role, iss: 'supabase', exp: Math.floor(Date.now() / 1000) + 3600 })
  ).toString('base64url');
  const input = `${header}.${payload}`;
  return `${input}.${createHmac('sha256', secret).update(input).digest('base64url')}`;
}
// Do not inherit application configuration; compose --env-file /dev/null also
// disables implicit .env discovery. Docker's own client environment is retained.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => /^(PATH|HOME|TMPDIR|DOCKER_[A-Z_]+)$/.test(key))
);
Object.assign(env, {
  STORAGE_DATA_VOLUME: 'storage-data',
  BP_BUCKET_PROOF_DB_PASSWORD: randomBytes(24).toString('hex'),
  BP_BUCKET_PROOF_JWT_SECRET: secret,
  BP_BUCKET_PROOF_ANON_KEY: jwt('anon'),
  BP_BUCKET_PROOF_SERVICE_KEY: jwt('service_role'),
});
const args = [
  'compose',
  '--env-file',
  '/dev/null',
  '--project-name',
  project,
  '--file',
  'deploy/selfhost/tests/file-buckets.compose.yml',
];
function docker(command) {
  const result = spawnSync('docker', command, {
    cwd: repositoryRoot,
    env,
    encoding: 'utf8',
    timeout: 240000,
    maxBuffer: 4 * 1024 * 1024,
  });
  if (result.status !== 0)
    throw new Error(
      `Docker command failed: ${command[0]} exit=${result.status}; raw output withheld to protect credentials`
    );
  return result.stdout.trim();
}
function compose(command) {
  return docker([...args, ...command]);
}
let started = false;
try {
  docker(['info', '--format', '{{.ServerVersion}}']);
  const config = JSON.parse(compose(['config', '--format', 'json']));
  assert.equal(config.name, project);
  assert.deepEqual(Object.keys(config.services).sort(), ['db', 'rest', 'storage']);
  const canonical = readFileSync(
    join(repositoryRoot, 'deploy/selfhost/docker-compose.yml'),
    'utf8'
  );
  for (const [service, settings] of Object.entries(config.services)) {
    const pinned = canonical.match(
      new RegExp(`^  ${service}:\\n[\\s\\S]*?^    image: ([^\\s]+)`, 'm')
    )?.[1];
    assert.equal(settings.image, pinned, `image pin mismatch: ${service}`);
    assert.equal(settings.logging.driver, 'none');
    assert.ok(settings.mem_limit > 0 && settings.mem_limit <= 768 * 1024 * 1024);
    assert.equal(settings.container_name, undefined);
    for (const mount of settings.volumes ?? []) {
      if (mount.type === 'bind') assert.ok(mount.read_only && mount.source.endsWith('.sql'));
      else assert.ok(config.volumes[mount.source].name.startsWith(`${project}_`));
    }
  }
  assert.deepEqual(
    config.services.storage.ports.map(({ host_ip, published, target }) => ({
      host_ip,
      published,
      target,
    })),
    [{ host_ip: '127.0.0.1', published: '0', target: 5000 }]
  );
  assert.ok(!config.services.db.ports && !config.services.rest.ports);
  const storageMount = config.services.storage.volumes.find(
    (mount) => mount.target === '/var/lib/storage'
  );
  assert.equal(storageMount.type, 'volume');
  assert.equal(storageMount.source, 'storage-data');
  console.log('PASS named-volume storage: source=storage-data target=/var/lib/storage');
  assert.ok(
    Object.values(config.volumes).every(
      (volume) => !volume.external && volume.name.startsWith(`${project}_`)
    )
  );
  console.log(
    `PASS isolation: project=${project} pinned-images=3 runtime-only-credentials loopback-only`
  );
  started = true;
  compose(['up', '--detach', '--wait', '--wait-timeout', '180']);
  const address = compose(['port', 'storage', '5000']);
  assert.match(address, /^127\.0\.0\.1:\d+$/);
  for (const pass of [1, 2]) {
    const result = spawnSync(process.execPath, ['scripts/bootstrap-file-buckets.mjs'], {
      cwd: repositoryRoot,
      env: {
        ...env,
        STORAGE_URL: `http://${address}`,
        SUPABASE_SERVICE_ROLE_KEY: env.BP_BUCKET_PROOF_SERVICE_KEY,
      },
      encoding: 'utf8',
      timeout: 240000,
      maxBuffer: 4 * 1024 * 1024,
    });
    // The bootstrap owns a credential-free output contract. Still redact every
    // generated credential before emitting child output as defense in depth.
    let output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
    for (const key of Object.keys(env).filter((key) => key.startsWith('BP_BUCKET_PROOF_')))
      output = output.split(env[key]).join('[REDACTED]');
    process.stdout.write(output);
    if (result.status !== 0)
      throw new Error(`Bootstrap proof run ${pass} failed: exit=${result.status}`);
    assert.ok(output.includes(`PASS bootstrap: buckets=7 created=${pass === 1 ? 7 : 0} probes=21`));
    console.log(`PASS real-storage run=${pass} exit=0`);
  }
} catch (error) {
  // Assertion errors may embed config/environment values; print only their
  // operator-authored message, not actual/expected objects or the stack.
  console.error(`FAIL proof: ${error.message.split('\n')[0]}`);
  process.exitCode = 1;
} finally {
  if (started) {
    try {
      compose(['down', '--volumes', '--remove-orphans']);
      for (const resource of ['container', 'volume', 'network']) {
        assert.equal(
          docker([
            resource,
            'ls',
            '--quiet',
            '--filter',
            `label=com.docker.compose.project=${project}`,
          ]),
          ''
        );
      }
      console.log('PASS isolation cleanup: project containers=0 volumes=0 networks=0');
    } catch {
      console.error(
        `FAIL isolation cleanup: project=${project}; retry its exact compose down --volumes command`
      );
      process.exitCode = 1;
    }
  }
}
