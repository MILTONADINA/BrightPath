import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, readFile, mkdir, chmod, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createObservations, pythonCollector, RENDERER_STATUS_TIMEOUT_MS, SHUTDOWN_HEARTBEAT, startDashboard,
  stopWithDeadline } from './server.mjs';
import { toolchainIdentity, toolchainWitnessCurrent } from './build.mjs';

const intervals = { graph: 60000, overview: 60000, authority: 60000 };
const fixture = mode => ({ read_only: true, mode, observed_at: new Date().toISOString(),
  ...(mode === 'activity' ? {} : { graph_sha256: 'fixture-graph', binding: 'fixture-binding' }),
  data: mode === 'activity' ? { validation: 'NOT_REVALIDATED', attempts: [], ownership: null }
    : { message: '<script>untrusted</script>' } });
const assets = new Map([['/', { type: 'text/html', body: '<!doctype html><title>Fixture</title>' }]]);
function request(viewer, route = '/api/state', { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(viewer.url + route, { method, headers }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers,
        body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', reject); req.end();
  });
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate, limit = 1000) {
  const deadline = performance.now() + limit;
  while (!predicate() && performance.now() < deadline) await pause(2);
  assert.ok(predicate(), 'condition reached within diagnostic bound');
}

test('expensive collectors serialize fairly and repeated snapshots cannot multiply or reorder work', async t => {
  let live = 0, peak = 0;
  const order = [];
  const store = createObservations(async view => {
    if (view === 'activity') return fixture(view);
    live += 1; peak = Math.max(peak, live); order.push(view);
    await pause(3); live -= 1; return fixture(view);
  }, { intervals: { graph: 1, overview: 1, authority: 1, activity: 2 }, dutyCycle: 1 });
  t.after(() => store.stop());
  for (let i = 0; i < 100; i += 1) store.snapshot();
  await until(() => order.length >= 9);
  assert.equal(peak, 1);
  assert.deepEqual(order.slice(0, 9), ['graph', 'overview', 'authority', 'graph', 'overview', 'authority', 'graph', 'overview', 'authority']);
});

test('failed expensive collections pay cooldown while recorded activity remains responsive', async t => {
  const order = [];
  let activityCalls = 0;
  const store = createObservations(async view => {
    if (view === 'activity') { activityCalls += 1; return fixture(view); }
    order.push(view); await pause(10);
    if (view === 'authority') throw new Error('Canonical failure retained');
    return fixture(view);
  }, { intervals: { graph: 1, overview: 1, authority: 1, activity: 2 }, dutyCycle: 0.1 });
  t.after(() => store.stop());
  await until(() => store.scheduler().initial_round_remaining === 0);
  const current = store.snapshot();
  assert.match(current.authority.error, /Canonical failure/);
  assert.ok(store.scheduler().cooldown_remaining_ms >= 60);
  const oldTimestamp = current.graph.value.observed_at;
  const sampled = activityCalls;
  await pause(20);
  assert.equal(order.length, 3);
  assert.ok(activityCalls > sampled);
  assert.equal(store.snapshot().graph.value.observed_at, oldTimestamp);
  assert.equal(store.snapshot().graph.schedule, 'cooling');
});

test('collection keeps running beyond former deadlines without aborting either lane', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const pending = new Map();
  const store = createObservations((view, signal) => new Promise(resolve => {
    pending.set(view, { signal, resolve });
  }), { intervals });
  const flush = () => new Promise(setImmediate);
  t.after(() => { t.mock.timers.reset(); });
  await flush();
  assert.deepEqual([...pending.keys()].sort(), ['activity', 'graph']);
  t.mock.timers.tick(24 * 60 * 60 * 1000);
  for (const { signal } of pending.values()) assert.equal(signal.aborted, false);
  pending.get('activity').resolve(fixture('activity'));
  for (const view of ['graph', 'overview', 'authority']) {
    pending.get(view).resolve(fixture(view));
    await flush();
    assert.equal(store.snapshot()[view].state, 'observed');
    assert.equal(store.snapshot()[view].error, null);
  }
  assert.equal(store.scheduler().initial_round_remaining, 0);
  await store.stop();
});

test('quiescence failure in either lane aborts its sibling and suppresses late success until restart', async t => {
  for (const failing of ['graph', 'activity']) {
    await t.test(failing, async t => {
      const calls = [], aborted = [];
      const store = createObservations((view, signal) => new Promise((resolve, reject) => {
        calls.push(view);
        signal.addEventListener('abort', () => aborted.push(view), { once: true });
        setTimeout(() => view === failing
          ? reject(Object.assign(new Error('Unverified descendant'), { code: 'OBSERVER_NOT_QUIESCENT' }))
          : resolve(fixture(view)), view === failing ? 5 : 30);
      }), { intervals: { graph: 1, overview: 1, authority: 1, activity: 1 } });
      t.after(() => store.stop());
      await until(() => store.scheduler().blocked !== null);
      await pause(45);
      assert.deepEqual(calls.sort(), ['activity', 'graph']);
      assert.deepEqual(aborted.sort(), ['activity', 'graph']);
      for (const slot of Object.values(store.snapshot())) {
        assert.equal(slot.value, null);
        assert.equal(slot.schedule, 'blocked');
        assert.equal(slot.state, 'unavailable');
      }
    });
  }
});

test('raw activity cannot claim source binding or refresh canonical stale data and errors', async t => {
  let rawCalls = 0;
  const old = { ...fixture('graph'), observed_at: new Date(Date.now() - 600000).toISOString() };
  const store = createObservations(async view => {
    if (view === 'graph') return old;
    if (view === 'overview') throw new Error('Canonical unavailable');
    if (view === 'activity') { rawCalls += 1; return { ...fixture(view), binding: 'forged-current-binding' }; }
    return fixture(view);
  }, { intervals: { ...intervals, activity: 2 } });
  t.after(() => store.stop());
  await until(() => rawCalls >= 3 && store.scheduler().initial_round_remaining === 0);
  assert.equal(store.snapshot().graph.value.observed_at, old.observed_at);
  assert.equal(store.snapshot().graph.state, 'stale');
  assert.match(store.snapshot().overview.error, /Canonical unavailable/);
  assert.equal(store.snapshot().activity.value, null);
  assert.match(store.snapshot().activity.error, /unrevalidated/);
});

test('stop cancels queued work and suppresses both lanes late output', async () => {
  const calls = [], aborted = [];
  const store = createObservations((view, signal) => new Promise(resolve => {
    calls.push(view);
    signal.addEventListener('abort', () => aborted.push(view), { once: true });
    setTimeout(() => resolve(fixture(view)), 20);
  }), { intervals: { graph: 1, overview: 1, authority: 1, activity: 1 } });
  await until(() => calls.length === 2);
  await store.stop();
  await pause(30);
  assert.deepEqual(calls.sort(), ['activity', 'graph']);
  assert.deepEqual(aborted.sort(), ['activity', 'graph']);
  for (const slot of Object.values(store.snapshot())) assert.equal(slot.value, null);
});

test('activity retains its smaller output limit and supports explicit cancellation', async t => {
  const collect = await processFixture(t, "process.stdout.write('x'.repeat(65 * 1024));");
  await assert.rejects(collect('activity', new AbortController().signal), /exceeded its bound/);
  const store = createObservations((view, signal) => view === 'activity'
    ? new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('Activity cancelled')), { once: true }))
    : Promise.resolve(fixture(view)), { intervals });
  t.after(() => store.stop());
  await until(() => store.scheduler().initial_round_remaining === 0);
  assert.equal(store.snapshot().activity.refreshing, true);
  await store.stop();
  assert.match(store.snapshot().activity.error, /cancelled/);
  assert.equal(store.snapshot().activity.value, null);
  for (const view of ['graph', 'overview', 'authority']) assert.equal(store.snapshot()[view].state, 'observed');
  assert.equal(store.scheduler().blocked, null);
});

test('listener is loopback and fixed read routes return no-store framed-off responses', async t => {
  const boundAssets = new Map(assets);
  let serverState = 'CURRENT_BUILD';
  boundAssets.rendererStatus = async () => ({ state: serverState, input_sha256: 'a'.repeat(64),
    artifact_sha256: 'b'.repeat(64), source_sha256: 'c'.repeat(64) });
  const viewer = await startDashboard({ port: 0, collector: async view => fixture(view), assets: boundAssets, intervals });
  t.after(() => viewer.close());
  assert.equal(viewer.server.address().address, '127.0.0.1');
  const state = await request(viewer);
  assert.equal(state.status, 200); assert.equal(JSON.parse(state.body).read_only, true);
  assert.equal(state.headers['cache-control'], 'no-store');
  assert.equal(state.headers['x-frame-options'], 'DENY');
  assert.equal(state.headers['access-control-allow-origin'], undefined);
  assert.match(state.headers['content-security-policy'], /connect-src 'self'/);
  assert.equal((await request(viewer, '/')).status, 200);
  assert.equal((await request(viewer, '/healthz')).status, 200);
  assert.equal((await request(viewer, '/api/state', { method: 'HEAD' })).body, '');
  for (const identity of [undefined, '', 'secret-malformed-input', 'd'.repeat(64),
    'A'.repeat(64), 'a'.repeat(64) + ', ' + 'a'.repeat(64), ['a'.repeat(64), 'a'.repeat(64)]]) {
    const headers = identity === undefined ? {} : { 'X-Brightpath-Renderer': identity };
    const response = await request(viewer, '/api/state', { headers });
    const renderer = JSON.parse(response.body).renderer;
    assert.equal(renderer.state, 'RELOAD_REQUIRED');
    assert.equal(renderer.server_state, 'CURRENT_BUILD');
    assert.equal(renderer.server_artifact_sha256, 'b'.repeat(64));
    assert.equal(Object.hasOwn(renderer, 'artifact_sha256'), false);
    assert.equal(response.body.includes('secret-malformed-input'), false);
  }
  for (const expected of ['CURRENT_BUILD', 'STALE_BUILD', 'UNAVAILABLE']) {
    serverState = expected;
    const response = await request(viewer, '/api/state', { headers: { 'X-Brightpath-Renderer': 'a'.repeat(64) } });
    const renderer = JSON.parse(response.body).renderer;
    assert.equal(renderer.state, expected);
    assert.equal(renderer.server_state, expected);
    assert.equal(renderer.artifact_sha256, 'b'.repeat(64));
  }
});

test('host, origin and cross-site requests are refused', async t => {
  const viewer = await startDashboard({ port: 0, collector: async view => fixture(view), assets, intervals });
  t.after(() => viewer.close());
  for (const headers of [{ Host: 'evil.test' }, { Origin: 'https://evil.test' },
    { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site' }]) {
    assert.equal((await request(viewer, '/api/state', { headers })).status, 403);
  }
  assert.equal((await request(viewer, '/api/state', { headers: { Origin: viewer.url } })).status, 200);
});

test('mutations, arbitrary files, commands and evidence selection have no route', async t => {
  const viewer = await startDashboard({ port: 0, collector: async view => fixture(view), assets, intervals });
  t.after(() => viewer.close());
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    assert.equal((await request(viewer, '/api/state', { method })).status, 405);
  }
  for (const route of ['/run', '/api/state?command=run', '/api/state?evidence-dir=/tmp',
    '/%2e%2e/AGENTS.md', '/attempts.sqlite3', '/server.mjs', '/.env']) {
    assert.equal((await request(viewer, route)).status, 404);
  }
});

test('slow collectors do not block HTTP or multiply lanes', async t => {
  const calls = new Map();
  const collector = (view, signal) => new Promise((resolve, reject) => {
    calls.set(view, (calls.get(view) ?? 0) + 1);
    signal.addEventListener('abort', () => reject(new Error('Stopped')), { once: true });
  });
  const viewer = await startDashboard({ port: 0, collector, assets, intervals });
  t.after(() => viewer.close());
  const responses = await Promise.all(Array.from({ length: 10 }, () => request(viewer)));
  assert.ok(responses.every(response => response.status === 200));
  assert.deepEqual([...calls.keys()].sort(), ['activity', 'graph']);
  assert.deepEqual([...calls.values()], [1, 1]);
  assert.equal(JSON.parse(responses[0].body).views.overview.state, 'starting');
});

test('slow renderer freshness cannot block the read-only state response', { timeout: 5000 }, async t => {
  const boundAssets = new Map(assets);
  let latest, aborted = 0;
  boundAssets.rendererStatus = signal => {
    if (latest) return Promise.resolve(latest);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        latest = { state: 'CURRENT_BUILD', input_sha256: 'a'.repeat(64),
          artifact_sha256: 'b'.repeat(64), source_sha256: 'c'.repeat(64) };
        resolve(latest);
      }, RENDERER_STATUS_TIMEOUT_MS + 250);
      signal.addEventListener('abort', () => {
        aborted += 1;
        clearTimeout(timer);
        reject(new Error('freshness probe cancelled by response deadline'));
      }, { once: true });
    });
  };
  const viewer = await startDashboard({ port: 0, collector: async view => fixture(view), assets: boundAssets, intervals });
  t.after(() => viewer.close());
  const response = await Promise.race([
    request(viewer),
    pause(RENDERER_STATUS_TIMEOUT_MS * 3).then(() => { throw new Error('Renderer freshness blocked the HTTP response'); }),
  ]);
  const renderer = JSON.parse(response.body).renderer;
  assert.equal(response.status, 200);
  assert.equal(renderer.server_state, 'UNAVAILABLE');
  assert.equal(renderer.state, 'RELOAD_REQUIRED');
  await until(() => latest !== undefined, 1000);
  const recovered = JSON.parse((await request(viewer, '/api/state', { headers: { 'X-Brightpath-Renderer': 'a'.repeat(64) } })).body).renderer;
  assert.equal(recovered.server_state, 'CURRENT_BUILD');
  assert.equal(recovered.state, 'CURRENT_BUILD');
  assert.equal(aborted, 0);
});

test('viewer process exits after close cancels an active renderer freshness probe', { timeout: 7000 }, async () => {
  const source = `
    import { startDashboard } from ${JSON.stringify(new URL('./server.mjs', import.meta.url).href)};
    const assets = new Map([['/', { type: 'text/html', body: '<!doctype html>' }]]);
    let started;
    const activated = new Promise(resolve => { started = resolve; });
    assets.rendererStatus = signal => new Promise((resolve, reject) => {
      const keepAlive = setInterval(() => {}, 1000);
      console.log('PROBE_STARTED');
      started();
      signal?.addEventListener('abort', () => {
        clearInterval(keepAlive);
        reject(new Error('probe cancelled'));
      }, { once: true });
    });
    const collector = mode => Promise.resolve({ read_only: true, mode,
      observed_at: new Date().toISOString(),
      data: mode === 'activity' ? { validation: 'NOT_REVALIDATED', attempts: [], ownership: null } : {} });
    const viewer = await startDashboard({ port: 0, collector, assets });
    void fetch(viewer.url + '/api/state').catch(() => {});
    await activated;
    await viewer.close();
    console.log('CLOSED');
  `;
  const child = spawn(process.execPath, ['--input-type=module', '-e', source],
    { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '', stderr = '';
  child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  const result = await new Promise(resolve => {
    const deadline = setTimeout(() => { child.kill('SIGKILL'); resolve({ timeout: true }); }, 4000);
    child.once('close', (code, signal) => { clearTimeout(deadline); resolve({ code, signal }); });
    child.once('error', error => { clearTimeout(deadline); resolve({ error }); });
  });
  assert.deepEqual(result, { code: 0, signal: null }, `viewer did not drain its renderer probe: ${stdout} ${stderr}`);
  assert.match(stdout, /PROBE_STARTED/);
  assert.match(stdout, /CLOSED/);
});

test('errors retain last good data with explicit unavailability and redact local paths', async t => {
  const calls = new Map();
  const store = createObservations(async view => {
    calls.set(view, (calls.get(view) ?? 0) + 1);
    if (calls.get(view) > 1) throw new Error('Cannot read /private/tmp/secret-store/file.json');
    return fixture(view);
  }, { intervals: { graph: 10, overview: 10, authority: 10 } });
  t.after(() => store.stop());
  await pause(50);
  const view = store.snapshot().overview;
  assert.equal(view.state, 'unavailable'); assert.ok(view.value);
  assert.match(view.error, /\[local path\]/); assert.doesNotMatch(view.error, /secret-store/);
});

test('old observations stay stale and future-dated observations are refused', async t => {
  const store = createObservations(async view => ({ ...fixture(view),
    observed_at: new Date(Date.now() + (view === 'graph' ? 60000 : -600000)).toISOString(),
  }), { intervals });
  t.after(() => store.stop());
  await pause(5);
  assert.equal(store.snapshot().overview.state, 'stale');
  assert.equal(store.snapshot().graph.state, 'unavailable');
  assert.equal(store.snapshot().graph.value, null);
});

test('an observation resolving after explicit cancellation cannot become observed', async () => {
  const store = createObservations(async view => { await pause(30); return fixture(view); }, { intervals });
  await new Promise(setImmediate);
  await store.stop();
  assert.equal(store.snapshot().graph.state, 'unavailable');
  assert.equal(store.snapshot().graph.value, null);
});

test('viewer live timing is stable during observation and never invents executor start time', async t => {
  const value = { ...fixture('overview'), data: { attempts: { items: [{ id: 'live-fixture', live: true }] } } };
  const store = createObservations(async mode => mode === 'overview' ? value : fixture(mode),
    { intervals: { graph: 20, overview: 20, authority: 20 } });
  t.after(() => store.stop());
  await pause(5);
  const first = store.snapshot().overview.value.data.attempts.items[0];
  assert.ok(Number.isFinite(Date.parse(first.viewer_observed_live_since)));
  await pause(40);
  assert.equal(store.snapshot().overview.value.data.attempts.items[0].viewer_observed_live_since,
    first.viewer_observed_live_since);
  assert.ok(Date.parse(store.snapshot().overview.value.data.attempts.items[0].viewer_last_observed_live_at)
    >= Date.parse(first.viewer_last_observed_live_at));
  assert.equal(first.started_at, undefined);
  assert.equal(value.data.attempts.items[0].viewer_observed_live_since, undefined);
});

test('occupied ports fail explicitly and stop only new collectors', async t => {
  const first = await startDashboard({ port: 0, collector: async view => fixture(view), assets, intervals });
  t.after(() => first.close());
  await assert.rejects(startDashboard({ port: first.server.address().port,
    collector: async view => fixture(view), assets, intervals }), { code: 'EADDRINUSE' });
  assert.equal((await request(first, '/healthz')).status, 200);
});

async function processFixture(t, source) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'brightpath-viewer-process-'));
  t.after(() => rm(directory, { recursive: true }));
  const executable = path.join(directory, 'fixture-python');
  await writeFile(executable, `#!${process.execPath}\n${source}\n`, { mode: 0o700 });
  return pythonCollector({ root: directory, evidenceDir: directory, python: executable });
}

test('collector uses fixed arguments and clears application environment', async t => {
  const collect = await processFixture(t, `
    if (process.env.BRIGHTPATH_VIEWER_SECRET_PROBE) process.exit(7);
    const args = process.argv.slice(2);
    if (args[0] !== '-B' || !args[1].endsWith('/scripts/masterpiece/graph_dashboard.py')
      || args[2] !== '--evidence-dir' || args[4] !== '--mode' || args[5] !== 'overview') process.exit(8);
    console.log(JSON.stringify({ mode:'overview', read_only:true, observed_at:new Date().toISOString(), data:{} }));
  `);
  const previous = process.env.BRIGHTPATH_VIEWER_SECRET_PROBE;
  process.env.BRIGHTPATH_VIEWER_SECRET_PROBE = 'must-not-reach-child';
  t.after(() => { if (previous === undefined) delete process.env.BRIGHTPATH_VIEWER_SECRET_PROBE;
    else process.env.BRIGHTPATH_VIEWER_SECRET_PROBE = previous; });
  assert.equal((await collect('overview', new AbortController().signal)).read_only, true);
  await assert.rejects(collect('run', new AbortController().signal), /Unknown observation/);
});

test('dashboard default collector uses a pinned absolute Python executable', async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'brightpath-viewer-pinned-python-'));
  t.after(() => rm(directory, { recursive: true }));
  const executable = path.join(directory, 'pinned-python');
  await writeFile(executable, `#!${process.execPath}\n
    const args = process.argv.slice(2);
    const mode = args[args.indexOf('--mode') + 1];
    const data = mode === 'activity'
      ? { validation: 'NOT_REVALIDATED', attempts: [], ownership: null } : { fixture: true };
    console.log(JSON.stringify({ mode, read_only: true, observed_at: new Date().toISOString(), data }));
  `, { mode: 0o700 });
  const viewer = await startDashboard({ root: directory, evidenceDir: directory, port: 0,
    pythonExecutable: executable, assets, intervals: { graph: 20, overview: 20, authority: 20, activity: 20 }, dutyCycle: 1 });
  t.after(() => viewer.close());
  let state;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    state = JSON.parse((await request(viewer)).body);
    if (state.views.activity.state === 'observed') break;
    await pause(20);
  }
  assert.equal(state.views.activity.state, 'observed', JSON.stringify(state.views.activity));
  await assert.rejects(startDashboard({ root: directory, evidenceDir: directory,
    pythonExecutable: 'python3', assets }), /absolute Python executable/);
});

test('collector output overflow refuses instead of parsing a partial response', async t => {
  const collect = await processFixture(t, `process.stdout.write('x'.repeat(9 * 1024 * 1024));`);
  await assert.rejects(collect('overview', new AbortController().signal), /exceeded its bound/);
});

test('aborting collector terminates its own child and cannot admit its output', async t => {
  const collect = await processFixture(t, `setInterval(() => {}, 100);`);
  const controller = new AbortController();
  const pending = collect('overview', controller.signal);
  controller.abort();
  await assert.rejects(pending, /stopped or cancelled/);
});

test('toolchain identity binds installed transitive bytes, modes, additions and optional resolution', async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'brightpath-toolchain-fixture-'));
  t.after(() => rm(directory, { recursive: true }));
  for (const filename of ['package.json', 'apps/portal/package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml']) {
    await mkdir(path.dirname(path.join(directory, filename)), { recursive: true });
    await writeFile(path.join(directory, filename), filename.endsWith('.json') ? '{}' : 'fixture');
  }
  const browser = path.join(directory, 'chromium-1234', 'chrome');
  await mkdir(path.dirname(browser));
  await writeFile(browser, 'fixture browser binary');
  async function dependency(name, extra = {}) {
    const folder = path.join(directory, 'node_modules', name);
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, 'package.json'), JSON.stringify({ name, main: 'index.js', ...extra }));
    await writeFile(path.join(folder, 'index.js'), name === '@playwright/test'
      ? `exports.chromium={executablePath:()=>${JSON.stringify(browser)}};` : 'module.exports = {};');
    return folder;
  }
  for (const name of ['vite', 'typescript', 'react', 'react-dom', '@mui/material', '@emotion/react',
    '@emotion/styled', '@types/react', '@types/react-dom', '@playwright/test']) await dependency(name);
  const transitive = await dependency('fixture-transitive');
  await dependency('vite', { dependencies: { 'fixture-transitive': '1' },
    optionalDependencies: { 'fixture-optional': '1', 'fixture-no-manifest': '1' } });
  const identity = () => toolchainIdentity(directory);
  let previous = (await identity()).sha256;
  assert.equal((await identity()).sha256, previous);
  for (const change of [
    () => writeFile(path.join(transitive, 'index.js'), 'module.exports = {changed:true};'),
    () => chmod(path.join(transitive, 'index.js'), 0o700),
    () => writeFile(path.join(transitive, 'new.js'), 'new input'),
    () => dependency('fixture-optional'),
    () => writeFile(browser, 'different fixture browser'),
  ]) {
    await change();
    const next = (await identity()).sha256;
    assert.notEqual(next, previous);
    previous = next;
  }
  const before = await identity();
  const lookup = path.join(await realpath(directory), 'node_modules');
  assert.ok(before.witness.some(([kind, filename]) => kind === 'stat' && filename === lookup));
  assert.equal(await toolchainWitnessCurrent(before.witness), true);
  // A warm Node resolver can retain the old package resolution. Renderer
  // freshness must still notice a newly executable .js shadow and require restart.
  const shadow = path.join(lookup, 'fixture-transitive.js');
  await writeFile(shadow, 'module.exports = {shadow:true};');
  assert.equal(await toolchainWitnessCurrent(before.witness), false);
  await rm(shadow);
  await mkdir(path.join(lookup, 'fixture-no-manifest'));
  await writeFile(path.join(lookup, 'fixture-no-manifest/index.js'), 'module.exports = {newExecutable:true};');
  await assert.rejects(identity(), /Manifestless Node dependency resolution is unsupported/);
});

test('TERM-resistant grandchild cannot hang collector stop or turn timeout into success', { timeout: 10000 }, async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'brightpath-collector-tree-'));
  t.after(() => rm(directory, { recursive: true }));
  const pidfile = path.join(directory, 'owned-grandchild.json');
  const source = `
    const { spawn } = require('node:child_process');
    const fs = require('node:fs');
    const grandchild = spawn(process.execPath, ['-e', "process.on('SIGTERM',()=>{});setInterval(()=>{},100)"],
      { stdio: ['ignore', 'inherit', 'inherit'], detached: false });
    fs.writeFileSync(${JSON.stringify(pidfile)}, JSON.stringify({parent:process.pid, child:grandchild.pid}));
    process.on('SIGTERM',()=>{});setInterval(()=>{},100);
  `;
  const collect = await processFixture(t, source);
  const controller = new AbortController();
  const pending = collect('overview', controller.signal);
  let owned;
  const deadline = Date.now() + 3000;
  while (!owned && Date.now() < deadline) {
    try { owned = JSON.parse(await readFile(pidfile, 'utf8')); } catch { await pause(10); }
  }
  assert.ok(owned?.child > 1);
  // These exact fixture PIDs were reported by our owned child, never caller input.
  t.after(() => { for (const pid of [owned.child, owned.parent]) {
    try { process.kill(pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
  } });
  controller.abort();
  await assert.rejects(pending, /stopped or cancelled/);
  if (process.env.BRIGHTPATH_DASHBOARD_ENCLOSED) {
    // Do not kill the shared worker group; an enclosing runtime must refuse
    // admission while this descendant is live. This fixture cleans its own PID.
    assert.doesNotThrow(() => process.kill(owned.child, 0));
  } else {
    await pause(100);
    assert.throws(() => process.kill(owned.child, 0), { code: 'ESRCH' });
  }
});

test('overflow with a retained enclosed grandchild blocks automatic recollection', { timeout: 10000 }, async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'brightpath-overflow-tree-'));
  t.after(() => rm(directory, { recursive: true }));
  const pidfile = path.join(directory, 'owned-child.json');
  const previous = process.env.BRIGHTPATH_DASHBOARD_ENCLOSED;
  process.env.BRIGHTPATH_DASHBOARD_ENCLOSED = '1';
  t.after(() => { if (previous === undefined) delete process.env.BRIGHTPATH_DASHBOARD_ENCLOSED;
    else process.env.BRIGHTPATH_DASHBOARD_ENCLOSED = previous; });
  const collect = await processFixture(t, `
    const { spawn } = require('node:child_process');
    const fs = require('node:fs');
    const grandchild = spawn(process.execPath, ['-e',
      "process.on('SIGTERM',()=>{});process.send('ready');setInterval(()=>{},100)"],
      { detached:false, stdio:['ignore','inherit','inherit','ipc'] });
    grandchild.on('message', () => {
      fs.writeFileSync(${JSON.stringify(pidfile)}, JSON.stringify({pid:grandchild.pid}));
      process.stdout.write('x'.repeat(9*1024*1024));
    });
    process.on('SIGTERM',()=>{});setInterval(()=>{},100);
  `);
  let calls = 0;
  const store = createObservations((mode, signal) => {
    if (mode !== 'overview') return Promise.resolve(fixture(mode));
    calls++;
    return collect(mode, signal);
  }, { intervals: { graph:60000, authority:60000, overview:5 } });
  t.after(() => store.stop());
  let pid;
  t.after(() => { if (pid) { try { process.kill(pid, 'SIGKILL'); }
    catch (error) { if (error.code !== 'ESRCH') throw error; } } });
  const deadline = Date.now() + 4000;
  while (!store.snapshot().overview.error && Date.now() < deadline) await pause(20);
  pid = JSON.parse(await readFile(pidfile, 'utf8')).pid;
  assert.match(store.snapshot().overview.error, /exceeded its bound; enclosing worker/);
  await pause(100);
  assert.equal(calls, 1);
  assert.doesNotThrow(() => process.kill(pid, 0));
});

test('INV-VERIFY-087: a close() that never settles ends in exit(1) within the deadline, not endless heartbeats', { timeout: 5000 }, async () => {
  const logs = [], failures = [], exits = [];
  const options = { deadlineMs: 120, intervalMs: 10, log: m => logs.push(m), fail: m => failures.push(m),
    exit: code => exits.push(code) };
  const pending = stopWithDeadline(() => new Promise(() => {}), options);
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.deepEqual(exits, [1]);
  assert.match(failures.join('\n'), /exceeded its deadline/);
  assert.ok(logs.length >= 2 && logs.every(m => m === SHUTDOWN_HEARTBEAT));
  const heartbeatsAtExit = logs.length;
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(logs.length, heartbeatsAtExit, 'heartbeat must stop once the deadline fires');
  void pending;

  const settled = { logs: [], failures: [], exits: [] };
  await stopWithDeadline(() => new Promise(resolve => setTimeout(resolve, 20)), { deadlineMs: 120, intervalMs: 10,
    log: m => settled.logs.push(m), fail: m => settled.failures.push(m), exit: code => settled.exits.push(code) });
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.deepEqual(settled.exits, []);
  assert.deepEqual(settled.failures, []);
});
