import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { bootstrapFileBuckets, storageEndpoint } from '../../../scripts/bootstrap-file-buckets.mjs';
import {
  bucketMatches,
  constant,
  makeBucketCatalogue,
  planBuckets,
  readBucketCatalogue,
} from '../../../scripts/file-bucket-plan.mjs';

const input = () => ({
  buckets: [{ name: 'file-quarantine', isPublic: false }],
  quarantine: 'file-quarantine',
  maxBytes: 4,
  allowed: ['image/png', 'application/pdf', 'image/png'],
  denied: ['text/html'],
});
const catalogue = () => makeBucketCatalogue(input());

// Behavioural Storage transport double for failure injection; the compose runner
// separately proves the same workflow against the real pinned storage-api image.
function provider({ existing = [], fault, endpoint = 'http://127.0.0.1/' } = {}) {
  const buckets = structuredClone(existing);
  const objects = new Map();
  const calls = [];
  const logs = [];
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const fetchImpl = async (url, options) => {
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(url.origin, new URL(endpoint).origin);
    assert.ok(url.pathname.startsWith(new URL(endpoint).pathname));
    const path = url.pathname.slice(new URL(endpoint).pathname.length);
    const method = options.method;
    calls.push({ path, ...options });
    const overridden = fault?.({ path, method, options, reply, objects, buckets });
    if (overridden) return overridden;
    if (path === 'bucket' && method === 'GET') return reply(buckets);
    if (path === 'bucket' && method === 'POST') {
      buckets.push(JSON.parse(options.body));
      return reply({});
    }
    if (path.startsWith('bucket/'))
      return reply(buckets.find((bucket) => bucket.id === path.slice(7)));
    const match = path.match(/^object\/(?:upload\/sign\/|authenticated\/|public\/)?([^/]+)\/(.*)$/);
    if (method === 'DELETE') {
      for (const key of JSON.parse(options.body).prefixes) objects.delete(key);
      return reply([]);
    }
    assert.ok(match);
    const key = match[2];
    if (path.startsWith('object/upload/sign/')) {
      if (method === 'POST') return reply({ url: `/${path}?token=fixture-capability` });
      assert.equal(options.headers.Authorization, undefined);
      if (options.headers['Content-Type'] === 'application/x-brightpath-bootstrap-denied')
        return reply({ message: 'mime type not supported' }, 400);
      if (options.body.length > 4) return reply({ message: 'Payload too large' }, 413);
    }
    if (method === 'POST') {
      objects.set(key, options.body);
      return reply({});
    }
    if (path.startsWith('object/public/')) {
      assert.equal(options.headers.Authorization, undefined);
      assert.equal(options.headers.apikey, undefined);
      return reply({ message: 'Bucket not found' }, 404);
    }
    return objects.has(key)
      ? new Response(objects.get(key))
      : reply({ message: 'Object not found' }, 404);
  };
  return {
    buckets,
    objects,
    calls,
    logs,
    run: () =>
      bootstrapFileBuckets({
        endpoint,
        credential: 'unit-test-service-credential',
        catalogue: catalogue(),
        fetchImpl,
        log: (line) => logs.push(line),
      }),
  };
}

test('source projection enumerates all seven lifecycle buckets, exact ceiling and safe MIME union', () => {
  const actual = readBucketCatalogue();
  assert.deepEqual(
    actual.map((bucket) => bucket.name).sort(),
    [
      'file-quarantine',
      'file-staging',
      'file-promoted',
      'issued-documents',
      'uploads',
      'shared-resources',
      'student-photos',
    ].sort()
  );
  for (const bucket of actual) {
    assert.equal(bucket.file_size_limit, 52428800);
    assert.equal(bucket.public, false);
    assert.equal(bucket.allowed_mime_types.length, 9);
    assert.ok(bucket.allowed_mime_types.includes('application/pdf'));
    assert.ok(!bucket.allowed_mime_types.includes('text/html'));
  }
});

test('constant projection evaluates data and rejects execution, syntax errors and absent constants', () => {
  assert.deepEqual(constant("const A = [{name: 'private', public: false, size: 2 * 3}];", 'A'), [
    { name: 'private', public: false, size: 6 },
  ]);
  assert.throws(() => constant('const A = process.exit();', 'A'), /Unsupported/);
  assert.throws(() => constant('const A = [;', 'A'), /Invalid/);
  assert.throws(() => constant('const B = 1;', 'A'), /Missing/);
});

test('MIME union deduplicates and sorts without broadening category authority', () => {
  assert.deepEqual(catalogue()[0].allowed_mime_types, ['application/pdf', 'image/png']);
});

test('planning creates only missing buckets and leaves matching metadata untouched', () => {
  assert.deepEqual(planBuckets(catalogue(), []), catalogue());
  assert.deepEqual(planBuckets(catalogue(), catalogue()), []);
  assert.ok(
    bucketMatches(catalogue()[0], {
      ...catalogue()[0],
      file_size_limit: '4',
      allowed_mime_types: ['image/png', 'application/pdf'],
    })
  );
});

test('planning refuses public known and unknown buckets and missing privacy metadata', () => {
  for (const observed of [
    { id: 'unknown', public: true },
    { id: 'unknown' },
    { ...catalogue()[0], public: true },
  ]) {
    assert.throws(() => planBuckets(catalogue(), [observed]), /public or unclassified/);
  }
});

test('planning refuses mis-sized, unlimited, MIME-drifted and duplicate inventories', () => {
  for (const delta of [
    { file_size_limit: 5 },
    { file_size_limit: null },
    { allowed_mime_types: null },
    { allowed_mime_types: ['image/*'] },
    { name: 'different' },
  ]) {
    assert.throws(
      () => planBuckets(catalogue(), [{ ...catalogue()[0], ...delta }]),
      /configuration drift/
    );
  }
  assert.throws(() => planBuckets(catalogue(), [...catalogue(), ...catalogue()]), /Duplicate/);
  assert.throws(() => planBuckets(catalogue(), {}), /Invalid/);
});

test('catalogue fails closed on missing quarantine, public, duplicate and invalid bucket names', () => {
  for (const buckets of [
    [],
    [{ name: 'other', isPublic: false }],
    [{ name: 'file-quarantine', isPublic: true }],
    [...input().buckets, ...input().buckets],
    [...input().buckets, { isPublic: false }],
    [{ name: '../file-quarantine', isPublic: false }],
  ]) {
    assert.throws(() => makeBucketCatalogue({ ...input(), buckets }));
  }
});

test('catalogue rejects wildcard, denied, empty MIME lists and unsafe ceilings', () => {
  for (const allowed of [['image/*'], ['text/html'], []])
    assert.throws(() => makeBucketCatalogue({ ...input(), allowed }));
  for (const maxBytes of [0, -1, 1.5, 52428801])
    assert.throws(() => makeBucketCatalogue({ ...input(), maxBytes }));
});

test('endpoint permits explicit hosted Storage path and loopback, refuses unsafe transports and URL credentials', () => {
  assert.equal(
    storageEndpoint('https://project.invalid/storage/v1').href,
    'https://project.invalid/storage/v1/'
  );
  assert.equal(storageEndpoint('http://127.0.0.1:5000').pathname, '/');
  for (const value of [
    'bad',
    'http://remote.invalid',
    'ftp://remote.invalid',
    ['https://', 'user', ':', 'pass', '@project.invalid'].join(''),
    'https://project.invalid/?token=x',
    'https://project.invalid/#x',
  ])
    assert.throws(() => storageEndpoint(value));
});

test('bootstrap creates, reads back, probes actual existing bytes and is idempotent on rerun', async () => {
  const api = provider();
  await api.run();
  await api.run();
  assert.equal(
    api.calls.filter((call) => call.path === 'bucket' && call.method === 'POST').length,
    1
  );
  assert.ok(api.logs.includes('PASS bootstrap: buckets=1 created=0 probes=3'));
  assert.ok(
    api.logs.includes(
      'PASS preflight file-quarantine: control upload/read (file backend requires extended attributes)'
    )
  );
  assert.equal(api.objects.size, 0);
  assert.equal(
    api.calls.find((call) => call.path.endsWith('/oversize') && call.method === 'PUT').body.length,
    5
  );
  assert.ok(!api.logs.join('\n').includes('unit-test-service-credential'));
  assert.ok(!api.logs.join('\n').includes('fixture-capability'));
});

test('missing credential fails before any request', async () => {
  await assert.rejects(
    bootstrapFileBuckets({
      endpoint: 'http://127.0.0.1',
      credential: '',
      catalogue: catalogue(),
      fetchImpl: () => assert.fail('unexpected request'),
    }),
    /required/
  );
});

test('gateway-prefixed endpoint keeps provider-relative signed uploads under storage/v1', async () => {
  const api = provider({ endpoint: 'https://project.invalid/storage/v1/' });
  await api.run();
  assert.equal(api.calls.filter((call) => call.method === 'PUT').length, 2);
  assert.ok(api.logs.includes('PASS bootstrap: buckets=1 created=1 probes=3'));
  assert.equal(api.objects.size, 0);
});

test('read-back mismatch cannot be a success', async () => {
  const api = provider({
    fault: ({ path, method, reply }) =>
      path.startsWith('bucket/')
        ? reply({ ...catalogue()[0], file_size_limit: 1 })
        : path === 'bucket' && method === 'POST'
          ? reply({})
          : undefined,
  });
  await assert.rejects(api.run(), /read-back mismatch/);
  assert.equal(api.logs.length, 0);
});

test('a bucket missing from the final inventory cannot be a success', async () => {
  const api = provider({
    fault: ({ path, method, reply }) =>
      path.startsWith('bucket/')
        ? reply(catalogue()[0])
        : path === 'bucket' && method === 'POST'
          ? reply({})
          : undefined,
  });
  await assert.rejects(api.run(), /Bucket missing after provisioning/);
  assert.ok(!api.logs.some((line) => line.startsWith('PASS bootstrap:')));
});

test('public access to the existing control object is a failure, with cleanup', async () => {
  const api = provider({
    fault: ({ path }) => (path.startsWith('object/public/') ? new Response('exposed') : undefined),
  });
  await assert.rejects(api.run(), /Public read/);
  assert.equal(api.objects.size, 0);
});

test('accepting disallowed MIME or oversize uploads cannot pass, with cleanup', async () => {
  for (const suffix of ['/mime', '/oversize']) {
    const api = provider({
      fault: ({ path, method, reply }) =>
        method === 'PUT' && path.endsWith(suffix) ? reply({}) : undefined,
    });
    await assert.rejects(api.run(), /did not prove/);
    assert.equal(api.objects.size, 0);
  }
});

test('auth errors and unrelated provider errors are not size or MIME refusal proof', async () => {
  for (const status of [401, 403, 500]) {
    const api = provider({
      fault: ({ method, reply }) =>
        method === 'PUT' ? reply({ message: 'not authorized' }, status) : undefined,
    });
    await assert.rejects(api.run(), /did not prove/);
    assert.equal(api.objects.size, 0);
  }
});

test('missing control upload cannot yield a vacuous public-read success', async () => {
  const api = provider({
    fault: ({ path, method, reply }) =>
      path.startsWith('object/file-quarantine/') && method === 'POST'
        ? reply({ message: 'denied' }, 403)
        : undefined,
  });
  await assert.rejects(api.run(), /Control upload failed/);
  assert.ok(!api.logs.some((line) => line.includes('public read refused')));
});

test('unsupported file data mount fails preflight with a one-line cause and named-volume remedy', async () => {
  const api = provider({
    fault: ({ path, method, reply }) =>
      path.startsWith('object/file-quarantine/') && method === 'POST'
        ? reply({ message: 'ENOTSUP: private provider diagnostic' }, 500)
        : undefined,
  });
  await assert.rejects(api.run(), (error) => {
    assert.match(error.message, /Control upload failed: file-quarantine HTTP 500/);
    assert.match(error.message, /requires extended attributes/);
    assert.match(error.message, /set STORAGE_DATA_VOLUME=storage-data/);
    assert.ok(!error.message.includes('\n'));
    assert.ok(!error.message.includes('private provider diagnostic'));
    return true;
  });
  assert.equal(api.objects.size, 0);
  assert.ok(!api.calls.some((call) => call.method === 'PUT'));
  assert.ok(!api.logs.some((line) => line.startsWith('PASS preflight')));
  const unreadable = provider({
    fault: ({ path, objects }) =>
      path.startsWith('object/authenticated/file-quarantine/') && objects.size
        ? new Response('wrong bytes')
        : undefined,
  });
  await assert.rejects(
    unreadable.run(),
    /Control read failed:.*set STORAGE_DATA_VOLUME=storage-data/
  );
});

test('canonical Compose renders a Linux default bind and selectable named data volume without secrets', () => {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => /^(PATH|HOME|TMPDIR|DOCKER_[A-Z_]+)$/.test(key))
  );
  for (const named of [false, true]) {
    const result = spawnSync(
      'docker',
      [
        'compose',
        '--env-file',
        '/dev/null',
        '--project-name',
        'bp-job-storage-config',
        '--file',
        'deploy/selfhost/docker-compose.yml',
        'config',
        '--format',
        'json',
      ],
      {
        cwd: new URL('../../../', import.meta.url),
        env: { ...env, ...(named ? { STORAGE_DATA_VOLUME: 'storage-data' } : {}) },
        encoding: 'utf8',
        timeout: 30000,
      }
    );
    assert.equal(result.status, 0, result.stderr);
    const config = JSON.parse(result.stdout);
    const mount = config.services.storage.volumes.find(
      (value) => value.target === '/var/lib/storage'
    );
    assert.equal(mount.type, named ? 'volume' : 'bind');
    assert.equal(mount.bind.selinux, 'z');
    if (named) {
      assert.equal(mount.source, 'storage-data');
      assert.equal(config.volumes[mount.source].name, 'bp-job-storage-config_storage-data');
    } else assert.ok(mount.source.endsWith('/deploy/selfhost/volumes/storage'));
  }
});

test('signed capability may not send bytes or credentials to another origin or path', async () => {
  for (const url of [
    'https://attacker.invalid/object/upload/sign/x?token=x',
    '/wrong?token=x',
    '/object/upload/sign/file-quarantine/x',
  ]) {
    const api = provider({
      fault: ({ path, method, reply }) =>
        path.startsWith('object/upload/sign/') && method === 'POST' ? reply({ url }) : undefined,
    });
    await assert.rejects(api.run(), /Unsafe signed upload/);
    assert.ok(!api.calls.some((call) => call.method === 'PUT'));
  }
});

test('cleanup failure is fatal, not a green receipt', async () => {
  const api = provider({
    fault: ({ method, reply }) =>
      method === 'DELETE' ? reply({ message: 'failed' }, 500) : undefined,
  });
  await assert.rejects(api.run(), /metadata request refused: HTTP 500/);
  assert.ok(!api.logs.some((line) => line.startsWith('PASS bootstrap:')));
});

test('successful delete response without actual object removal is a failure', async () => {
  const api = provider({
    fault: ({ method, reply }) => (method === 'DELETE' ? reply([]) : undefined),
  });
  await assert.rejects(api.run(), /Probe absence was not proved/);
  assert.equal(api.objects.size, 1);
  assert.ok(!api.logs.some((line) => line.startsWith('PASS bootstrap:')));
});

test('CLI exits non-zero without runtime credentials and prints names only', () => {
  const result = spawnSync(process.execPath, ['scripts/bootstrap-file-buckets.mjs'], {
    cwd: new URL('../../../', import.meta.url),
    env: { STORAGE_URL: 'http://127.0.0.1:1' },
    encoding: 'utf8',
    timeout: 10000,
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr.trim(), 'FAIL bootstrap: SUPABASE_SERVICE_ROLE_KEY is required');
});

test('network exception details containing credentials are withheld', async () => {
  await assert.rejects(
    bootstrapFileBuckets({
      endpoint: 'http://127.0.0.1',
      credential: 'unit-test-service-credential',
      catalogue: catalogue(),
      fetchImpl: () => {
        throw new Error('unit-test-service-credential');
      },
    }),
    (error) => {
      assert.ok(error.message.includes('details withheld'));
      assert.ok(!error.message.includes('unit-test-service-credential'));
      return true;
    }
  );
});
