// Local observer only. HTTP routes cannot select commands, files or evidence stores.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

export const VIEWS = Object.freeze({ activity: 5000, overview: 5000, graph: 30000, authority: 60000 });
export const MAX_OUTPUT = 8 * 1024 * 1024;
export const RENDERER_STATUS_TIMEOUT_MS = 1000;
export const SHUTDOWN_HEARTBEAT = 'BrightPath read-only local graph shutdown: active';
const rootDefault = fileURLToPath(new URL('../../../', import.meta.url));

function safeError(error) {
  return String(error?.message ?? error).replace(/\/(?:Users|private|tmp|home)\/[^\s,;]+/g, '[local path]').slice(0, 700);
}

// A freshness probe that outlives the bounded race must not strip a real,
// loaded-build identity or its confirmed state. Keep the newest confirmed
// reading per assets object in a WeakMap so a copied Map of assets (as in
// tests) does not inherit a stale reading and still observes the cold path.
const rendererStatusCache = new WeakMap();

function createRendererStatus(assets) {
  const fallBack = () => rendererStatusCache.get(assets) ?? { state: 'UNAVAILABLE' };
  const draining = new Set();
  let pending = null, stopped = false;
  function read() {
    if (!assets.rendererStatus) return Promise.resolve({ state: 'UNBOUND_BUILD' });
    if (stopped) return Promise.resolve(fallBack());
    if (pending) return pending.response;
    const controller = new AbortController();
    let timer, onAbort;
    const cancelled = new Promise(resolve => {
      onAbort = () => resolve(fallBack());
      controller.signal.addEventListener('abort', onAbort, { once: true });
    });
    const probe = Promise.resolve().then(() => assets.rendererStatus(controller.signal)).then(result => {
      if (!controller.signal.aborted && result && typeof result === 'object'
        && typeof result.state === 'string') {
        rendererStatusCache.set(assets, result);
        return result;
      }
      return fallBack();
    }, () => fallBack()).finally(() => {
      draining.delete(probe);
      if (pending?.controller === controller) pending = null;
    });
    draining.add(probe);
    const deadline = new Promise(resolve => {
      timer = setTimeout(() => resolve(fallBack()), RENDERER_STATUS_TIMEOUT_MS);
    });
    const response = Promise.race([probe, cancelled, deadline]).finally(() => {
      clearTimeout(timer);
      controller.signal.removeEventListener('abort', onAbort);
    });
    pending = { controller, response };
    return response;
  }
  async function stop() {
    stopped = true;
    pending?.controller.abort();
    await Promise.all([...draining]);
  }
  return { read, stop };
}

export function pythonCollector({ root, evidenceDir, python = 'python3' }) {
  if (typeof python !== 'string' || !python || python.includes('\0')) throw new Error('Invalid Python executable');
  return (view, signal) => new Promise((resolve, reject) => {
    if (!Object.hasOwn(VIEWS, view)) return reject(new Error('Unknown observation'));
    if (signal.aborted) return reject(new Error('Observer stopped or cancelled'));
    // Standalone viewer owns each collector group. Registered checks MUST keep
    // every descendant in the already-retained worker group; never signal it.
    const registered = process.env.BRIGHTPATH_DASHBOARD_ENCLOSED !== undefined;
    if (registered && process.env.BRIGHTPATH_DASHBOARD_ENCLOSED !== '1') {
      return reject(new Error('Invalid enclosing graph worker mode'));
    }
    const child = spawn(python, ['-B', path.join(root, 'scripts/masterpiece/graph_dashboard.py'),
      '--evidence-dir', evidenceDir, '--mode', view, '--node-executable', process.execPath], {
      cwd: root, env: { PATH: process.env.PATH ?? '/usr/bin:/bin', PYTHONDONTWRITEBYTECODE: '1',
        LANG: 'en_US.UTF-8', PYTHONUNBUFFERED: '1' }, stdio: ['ignore', 'pipe', 'pipe'],
      detached: !registered,
    });
    let size = 0;
    const maximum = view === 'activity' ? 64 * 1024 : MAX_OUTPUT;
    const chunks = [];
    let failure;
    let killTimer;
    let forcedStop = false;
    const groupAlive = () => {
      if (registered || !child.pid) return false;
      try { process.kill(-child.pid, 0); return true; }
      catch (error) { if (error.code === 'ESRCH') return false; return true; }
    };
    const terminate = kind => {
      if (!child.pid) return;
      if (registered) child.kill(kind);
      else {
        try { process.kill(-child.pid, kind); }
        catch (error) { if (error.code !== 'ESRCH') failure ??= new Error('Collector termination could not be verified'); }
      }
    };
    const stop = () => {
      forcedStop = true;
      terminate('SIGTERM');
      killTimer ??= setTimeout(() => {
        terminate('SIGKILL');
        // A grandchild can retain pipes after its parent exits. Bound waiting;
        // registered descendants remain fenced by the enclosing durable group.
        child.stdout.destroy(); child.stderr.destroy();
      }, 1000);
    };
    signal.addEventListener('abort', stop, { once: true });
    if (signal.aborted) stop();
    child.stdout.on('data', chunk => {
      size += chunk.length;
      if (size > maximum) { failure = new Error('Observer output exceeded its bound'); stop(); }
      else chunks.push(chunk);
    });
    // Do not forward arbitrary interpreter stderr/private filesystem information.
    child.stderr.on('data', chunk => {
      size += chunk.length;
      if (size > maximum) { failure = new Error('Observer output exceeded its bound'); stop(); }
    });
    child.on('error', error => { failure = error; });
    child.on('close', async code => {
      if (groupAlive()) {
        failure ??= new Error('Collector left an unexpected descendant');
        stop();
        const deadline = Date.now() + 2000;
        while (groupAlive() && Date.now() < deadline) await new Promise(done => setTimeout(done, 25));
        if (groupAlive()) {
          failure = Object.assign(new Error('Collector termination remains unverified; automatic refresh stopped'),
            { code: 'OBSERVER_NOT_QUIESCENT' });
        }
      }
      if (killTimer) clearTimeout(killTimer);
      signal.removeEventListener('abort', stop);
      if (failure?.code === 'OBSERVER_NOT_QUIESCENT') return reject(failure);
      if (registered && forcedStop) {
        return reject(Object.assign(new Error((failure?.message ?? 'Observer stopped or cancelled')
          + '; enclosing worker must verify descendants'),
          { code: 'OBSERVER_NOT_QUIESCENT' }));
      }
      if (signal.aborted) return reject(new Error('Observer stopped or cancelled'));
      if (failure) return reject(failure);
      try {
        const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (code !== 0) throw new Error(result.error ?? 'Observation unavailable');
        if (result.mode !== view || result.read_only !== true || !result.data
          || !Number.isFinite(Date.parse(result.observed_at))) throw new Error('Invalid observer result');
        resolve(result);
      } catch (error) { reject(error); }
    });
  });
}

export function createObservations(collector, { intervals = VIEWS, dutyCycle = 0.1 } = {}) {
  if (!Number.isFinite(dutyCycle) || dutyCycle <= 0 || dutyCycle > 1) throw new Error('Invalid observer duty budget');
  const cadence = { ...VIEWS, ...intervals };
  for (const value of Object.values(cadence)) {
    if (!Number.isFinite(value) || value <= 0) throw new Error('Invalid observer cadence');
  }
  const expensive = ['graph', 'overview', 'authority'];
  const firstRound = new Set(expensive);
  const slots = Object.fromEntries(Object.keys(VIEWS).map(view => [view, {
    value: null, refreshing: false, error: null, lastAttempt: null, controller: null,
    pending: null, due: 0, duration: null,
  }]));
  let stopped = false, blocked = null, active = null, nextExpensive = 0;
  let expensiveTimer, activityTimer;
  const liveSamples = { overview: new Map(), activity: new Map() };
  const monotonic = () => performance.now();

  function fence(error) {
    blocked ??= safeError(error);
    clearTimeout(expensiveTimer); clearTimeout(activityTimer);
    for (const slot of Object.values(slots)) {
      slot.error = blocked;
      slot.controller?.abort();
    }
  }

  function sampleTimes(view, value) {
    if (!liveSamples[view]) return value;
    const items = view === 'activity' ? value.data.attempts : value.data.attempts?.items;
    if (!Array.isArray(items)) return value;
    value = structuredClone(value);
    const copied = view === 'activity' ? value.data.attempts : value.data.attempts.items;
    const seen = new Set(), samples = liveSamples[view];
    for (const item of copied) {
      const present = view === 'activity' ? item.group_observed_present === true : item.live === true;
      if (present && typeof item.id === 'string') {
        seen.add(item.id);
        if (!samples.has(item.id)) samples.set(item.id, value.observed_at);
        item.viewer_observed_live_since = samples.get(item.id);
        item.viewer_last_observed_live_at = value.observed_at;
      }
    }
    for (const id of samples.keys()) if (!seen.has(id)) samples.delete(id);
    return value;
  }

  function collect(view) {
    const slot = slots[view], started = monotonic();
    slot.refreshing = true;
    slot.lastAttempt = new Date().toISOString();
    slot.controller = new AbortController();
    slot.pending = Promise.resolve().then(() => collector(view, slot.controller.signal)).then(value => {
      if (stopped || blocked || slot.controller.signal.aborted) throw new Error('Observer stopped or cancelled');
      if (!value || value.mode !== view || value.read_only !== true || !value.data
        || !Number.isFinite(Date.parse(value.observed_at)) || Date.parse(value.observed_at) > Date.now() + 5000) {
        throw new Error('Invalid or future-dated observation');
      }
      if (view === 'activity' && (value.data.validation !== 'NOT_REVALIDATED'
        || !Array.isArray(value.data.attempts) || value.data.attempts.length > 16
        || value.data.attempts.some(item => item.validation !== 'NOT_REVALIDATED')
        || (value.data.ownership !== null && value.data.ownership?.validation !== 'NOT_REVALIDATED')
        || value.binding !== undefined || value.graph_sha256 !== undefined)) {
        throw new Error('Activity must remain explicitly unrevalidated');
      }
      slot.value = sampleTimes(view, value);
      slot.error = null;
    }).catch(error => {
      if (error?.code === 'OBSERVER_NOT_QUIESCENT') fence(error);
      slot.error = blocked ?? safeError(error);
    }).finally(() => {
      slot.duration = Math.max(0, monotonic() - started);
      slot.refreshing = false;
      slot.pending = null;
      slot.due = monotonic() + cadence[view];
    });
    return slot.pending;
  }

  function pump() {
    clearTimeout(expensiveTimer);
    if (stopped || blocked || active !== null) return;
    const now = monotonic();
    const view = [...expensive].sort((a, b) => slots[a].due - slots[b].due
      || expensive.indexOf(a) - expensive.indexOf(b))[0];
    const wait = Math.max(slots[view].due, nextExpensive) - now;
    if (wait > 0) {
      expensiveTimer = setTimeout(pump, Math.ceil(wait));
      return;
    }
    active = view;
    void collect(view).finally(() => {
      firstRound.delete(view);
      // The finite initial serialized round is explicit; errors are charged too.
      if (firstRound.size === 0) nextExpensive = monotonic() + slots[view].duration * (1 / dutyCycle - 1);
      active = null;
      pump();
    });
  }

  function activity() {
    if (stopped || blocked || slots.activity.pending) return;
    void collect('activity').finally(() => {
      if (!stopped && !blocked) activityTimer = setTimeout(activity, cadence.activity);
    });
  }

  pump(); activity();
  return {
    snapshot() {
      const now = monotonic();
      return Object.fromEntries(Object.entries(slots).map(([view, slot]) => {
        const staleAfter = Math.max(cadence[view] * 3, 15000);
        const age = slot.value ? Date.now() - Date.parse(slot.value.observed_at) : null;
        const deferred = view !== 'activity' && nextExpensive > now;
        return [view, { value: slot.value, refreshing: slot.refreshing,
          last_attempt_at: slot.lastAttempt, error: slot.error, stale_after_ms: staleAfter,
          last_collection_ms: slot.duration,
          schedule: blocked ? 'blocked' : slot.refreshing ? 'collecting' : deferred ? 'cooling'
            : slot.due <= now ? 'queued' : 'scheduled',
          next_eligible_at: new Date(Date.now() + Math.max(0, slot.due - now,
            view === 'activity' ? 0 : nextExpensive - now)).toISOString(),
          state: slot.error ? 'unavailable' : !slot.value ? 'starting' : age > staleAfter ? 'stale' : 'observed' }];
      }));
    },
    scheduler() {
      return { expensive_active: active, expensive_duty_fraction: dutyCycle,
        initial_round_remaining: firstRound.size, blocked,
        cooldown_remaining_ms: Math.max(0, nextExpensive - monotonic()) };
    },
    async stop() {
      stopped = true;
      clearTimeout(expensiveTimer); clearTimeout(activityTimer);
      for (const slot of Object.values(slots)) slot.controller?.abort();
      await Promise.all(Object.values(slots).map(slot => slot.pending));
    },
  };
}

const HEADERS = Object.freeze({
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer', 'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    + "img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
});

export async function startDashboard({ root = rootDefault, evidenceDir, port = 4317, collector,
  assets, intervals, dutyCycle, pythonExecutable } = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid local port');
  if (!collector && (!path.isAbsolute(evidenceDir ?? '') || evidenceDir.includes('\0'))) {
    throw new Error('An absolute private evidence directory is required');
  }
  if (pythonExecutable !== undefined && (typeof pythonExecutable !== 'string'
    || !path.isAbsolute(pythonExecutable) || pythonExecutable.includes('\0'))) {
    throw new Error('An absolute Python executable is required');
  }
  if (!assets) {
    const { buildAssets } = await import('./build.mjs');
    assets = await buildAssets(root);
  }
  const observations = createObservations(collector ?? pythonCollector({ root, evidenceDir,
    python: pythonExecutable ?? 'python3' }), { intervals, dutyCycle });
  const rendererProbe = createRendererStatus(assets);
  let actualPort;
  const server = http.createServer({ maxHeaderSize: 8192 }, async (req, res) => {
    const send = (status, content, type = 'application/json; charset=utf-8') => {
      res.writeHead(status, { ...HEADERS, 'Content-Type': type });
      res.end(req.method === 'HEAD' ? undefined : content);
    };
    const host = req.headers.host;
    if (![ `127.0.0.1:${actualPort}`, `localhost:${actualPort}` ].includes(host)) {
      return send(403, '{"error":"Untrusted Host"}');
    }
    if (req.headers.origin && req.headers.origin !== `http://${host}`) {
      return send(403, '{"error":"Cross-origin access is disabled"}');
    }
    if (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(req.headers['sec-fetch-site'])) {
      return send(403, '{"error":"Cross-site access is disabled"}');
    }
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, '{"error":"Read-only observer"}');
    if (req.url === '/api/state') {
      const built = await rendererProbe.read();
      const identities = [];
      for (let index = 0; index < req.rawHeaders.length; index += 2) {
        if (req.rawHeaders[index].toLowerCase() === 'x-brightpath-renderer') identities.push(req.rawHeaders[index + 1]);
      }
      const matches = identities.length === 1 && /^[a-f0-9]{64}$/.test(identities[0])
        && identities[0] === built.input_sha256;
      const { state: serverState, artifact_sha256: artifact, ...identity } = built;
      // This is local loaded-code metadata, not authentication or write authority.
      // Legacy tabs must not label this server's new artifact as their old code.
      const renderer = { ...identity, server_state: serverState, server_artifact_sha256: artifact,
        state: matches ? serverState : 'RELOAD_REQUIRED', ...(matches ? { artifact_sha256: artifact } : {}) };
      return send(200, JSON.stringify({ read_only: true, renderer, collection: observations.scheduler(), views: observations.snapshot() }));
    }
    if (req.url === '/healthz') return send(200, '{"read_only":true,"status":"listening"}');
    const asset = assets.get(req.url);
    if (!asset) return send(404, '{"error":"Unknown fixed route"}');
    send(200, asset.body, asset.type);
  });
  server.maxConnections = 32;
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.keepAliveTimeout = 2000;
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', () => { actualPort = server.address().port; resolve(); });
    });
  } catch (error) { await Promise.all([observations.stop(), rendererProbe.stop()]); throw error; }
  let closingDashboard;
  return { server, url: `http://127.0.0.1:${actualPort}`, close() {
    if (!closingDashboard) closingDashboard = (async () => {
      const closing = new Promise(resolve => server.close(resolve));
      server.closeAllConnections();
      await Promise.all([closing, observations.stop(), rendererProbe.stop()]);
    })();
    return closingDashboard;
  } };
}

export const SHUTDOWN_DEADLINE_MS = 30000;

// INV-VERIFY-087: the heartbeat proves the event loop is alive, not that close()
// progresses. A close() that never settles must end in a nonzero exit within a
// fixed bound, never in an endless heartbeat that holds the parent's wait open.
export async function stopWithDeadline(close, { deadlineMs = SHUTDOWN_DEADLINE_MS,
  log = message => console.log(message), fail = message => console.error(message),
  exit = code => process.exit(code), intervalMs = 1000 } = {}) {
  log(SHUTDOWN_HEARTBEAT);
  const heartbeat = setInterval(() => log(SHUTDOWN_HEARTBEAT), intervalMs);
  const deadline = setTimeout(() => {
    clearInterval(heartbeat);
    fail('viewer shutdown exceeded its deadline; forcing exit');
    exit(1);
  }, deadlineMs);
  try { await close(); }
  catch (error) { fail(safeError(error)); process.exitCode = 1; }
  finally { clearInterval(heartbeat); clearTimeout(deadline); }
}

async function main() {
  const args = process.argv.slice(2);
  const options = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    if (!['--evidence-dir', '--port', '--python-executable'].includes(key) || !args[index + 1] || options[key] !== undefined) {
      throw new Error('Usage: node scripts/masterpiece/dashboard/server.mjs --evidence-dir ABSOLUTE_DIR [--port 4317] [--python-executable ABSOLUTE_PATH]');
    }
    options[key] = args[index + 1];
  }
  const viewer = await startDashboard({ evidenceDir: options['--evidence-dir'],
    port: options['--port'] === undefined ? 4317 : Number(options['--port']),
    pythonExecutable: options['--python-executable'] });
  console.log(`BrightPath read-only local graph: ${viewer.url}`);
  console.log('Ctrl+C stops only this viewer. No graph or evidence state is changed.');
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await stopWithDeadline(() => viewer.close());
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(safeError(error)); process.exitCode = 1; });
}
