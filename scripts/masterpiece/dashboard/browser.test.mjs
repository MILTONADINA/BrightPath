// Actual Chromium rendering against synthetic observer data. Not real task evidence.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { appendFile, copyFile, mkdtemp, mkdir, symlink, rm, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildAssets } from './build.mjs';
import { startDashboard } from './server.mjs';

const root = process.env.BRIGHTPATH_DASHBOARD_TEST_ROOT ?? process.cwd();
const web = createRequire(path.join(root, 'apps/portal/package.json'));
const { chromium, expect } = web('@playwright/test');
const command = promisify(execFile);

async function attachedBrowser(t) {
  const profile = await mkdtemp(path.join(process.env.BRIGHTPATH_DASHBOARD_PROBE_DIRECTORY ?? os.tmpdir(), 'brightpath-viewer-chromium-'));
  // Playwright's launcher detaches Chromium. Own the fixed executable directly
  // so a killed Node/worker leaves surviving helpers inside the retained fence.
  const child = spawn(chromium.executablePath(), ['--headless', '--remote-debugging-port=0',
    '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-component-update', '--disable-extensions', '--disable-sync',
    '--disable-breakpad', '--disable-crashpad-for-testing', 'about:blank'],
  { detached: false, stdio: ['ignore', 'ignore', 'pipe'], env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin' } });
  let browser;
  let exited = false;
  const terminal = new Promise(resolve => child.once('exit', () => { exited = true; resolve(); }));
  const close = async () => {
    if (browser?.isConnected()) {
      const session = await browser.newBrowserCDPSession().catch(() => null);
      await session?.send('Browser.close').catch(() => {});
      await browser.close();
    }
    if (!exited) child.kill('SIGTERM');
    let timer;
    await Promise.race([terminal, new Promise(resolve => { timer = setTimeout(resolve, 1000); })]);
    clearTimeout(timer);
    if (!exited) { child.kill('SIGKILL'); await terminal; }
  };
  t.after(async () => {
    await close();
    await rm(profile, { recursive: true });
  });
  const endpoint = await new Promise((resolve, reject) => {
    let output = '';
    child.stderr.on('data', chunk => {
      output = (output + chunk).slice(-16384);
      const match = output.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[^\s]+)/);
      if (match) resolve(match[1]);
    });
    child.once('error', reject);
    child.once('exit', () => reject(new Error('Owned Chromium exited during startup')));
  });
  browser = await chromium.connectOverCDP(endpoint, { timeout: 0 });
  const { stdout } = await command('/bin/ps', ['-A', '-o', 'pid=,ppid=,pgid=']);
  const rows = stdout.trim().split('\n').map(line => line.trim().split(/\s+/).map(Number));
  const group = rows.find(([pid]) => pid === process.pid)?.[2];
  const owned = new Set([child.pid]);
  let previous;
  do {
    previous = owned.size;
    for (const [pid, parent] of rows) if (owned.has(parent)) owned.add(pid);
  } while (owned.size !== previous);
  assert.ok(group > 1);
  for (const [pid, , processGroup] of rows) if (owned.has(pid)) {
    assert.equal(processGroup, group, 'installed Chromium/helper must retain the enclosing process group');
  }
  if (process.env.BRIGHTPATH_DASHBOARD_PROBE_DIRECTORY) {
    await writeFile(path.join(process.env.BRIGHTPATH_DASHBOARD_PROBE_DIRECTORY, 'browser-ready.json'),
      JSON.stringify({ node: process.pid, browser: child.pid, group, processes: [...owned] }));
    // The external hostile fixture kills this worker after observing readiness.
    // This mode never emits an acceptance result and is not used by normal checks.
    await new Promise(() => {});
  }
  return browser;
}
const history = items => ({ items, total: items.length, omitted: 0 });
const node = (id, requires = []) => ({ id, requires, kind: 'task', authority: 'engineering',
  label: id, priority: 100, gaps: ['independent evidence'], package: 'GRAPH-SETUP' });
const data = {
  activity: { validation: 'NOT_REVALIDATED', ownership: { id: 'fixture-raw-owner',
    node: 'GRAPH-COMPLETION', owner: 'fixture-raw-engineer', seq: 9, validation: 'NOT_REVALIDATED' },
    attempts: [{ id: 'fixture-raw-attempt', task: 'GRAPH-RUNTIME', recorded_state: 'PASSED',
      validation: 'NOT_REVALIDATED', group_observed_present: true }] },
  graph: { nodes: [node('GRAPH-TASKS'), node('GRAPH-DASHBOARD', ['GRAPH-TASKS']),
    node('GRAPH-COMPLETION', ['GRAPH-TASKS'])], edges: [
      { from: 'GRAPH-DASHBOARD', to: 'GRAPH-TASKS', type: 'requires' },
      { from: 'GRAPH-COMPLETION', to: 'GRAPH-TASKS', type: 'requires' },
    ], total_nodes: 3, total_edges: 2 },
  overview: { ownership: { id: 'fixture-owner', node: 'GRAPH-DASHBOARD', owner: 'fixture-engineer', seq: 2,
    summary: '<img src=x onerror="window.dashboardInjected=true"> Source binding ' + 'a'.repeat(64),
    next_action: 'Inspect /private/tmp/' + 'evidence'.repeat(32) + '/result.json without truncation.' },
    checks: [{ id: 'GRAPH-RUNTIME', state: 'VERIFIED_LOCAL_CHECK', attempt: 'fixture-attempt',
      reason: 'Evidence receipt ' + 'b'.repeat(128) }],
    attempts: history([{ id: 'fixture-attempt', task: 'GRAPH-RUNTIME', recorded_state: 'PASSED',
      current_state: 'VERIFIED_LOCAL_CHECK', live: false, duration_seconds: 638.307, report_sha256: 'fixture-report' }]),
    scopes: history([{ id: 'fixture-scope', task: 'GRAPH-DASHBOARD', recovery: true,
      recorded_decision: 'ACCEPT', closed: true, application: 'MATCHES_PROPOSAL', paths: ['fixture.py'] }]),
    reviews: history([{ id: 'fixture-review', task: 'GRAPH-TASKS', kind: 'TASKS prerequisite',
      reviewer: 'fixture-reviewer', recorded_decision: 'REJECTED', request_sha256: 'fixture-request' }]),
    findings: history([{ id: 'FIXTURE-BLOCKER', clause: 'INV-VERIFY-052', detail: 'Independent review remains required.' }]) },
  authority: { primary: { action: 'RESUME_HANDOFF', node: 'GRAPH-DASHBOARD' },
    bootstrap: { state: 'NOT_ADMITTED' }, completion: [], orchestration: {
      orchestrator: { id: 'ASTRA-CTO', title: 'Graph orchestrator', activity: 'NOT_OBSERVED' },
      lanes: [
        { id: 'LUNA-SPEC', mode: 'READ_ONLY_ANALYSIS' },
        { id: 'LUNA-WRITER', mode: 'EXACT_SCOPE_WRITE' },
        { id: 'LUNA-INDEPENDENT-REVIEW', mode: 'INDEPENDENT_REVIEW' },
      ],
      concurrency: { read_only_parallel_limit: 7, shared_workspace_writer_limit: 1 },
      assignment: { state: 'REVIEW_AND_EXACT_SCOPE', selected_node: 'GRAPH-DASHBOARD',
        parallel_read_only_lanes: ['LUNA-SPEC', 'LUNA-DOMAIN'] },
      truth: 'Declared topology and routing only; activity remains NOT_OBSERVED until retained execution or handoff evidence proves it.'
    }, sweeps: { authority_evidence: [],
      blockers: ['Fixture: no qualified anchor'], note: 'Only canonical replay qualifies repeats.' } },
};
const wireGraph = graph => {
  const ids = new Map(graph.nodes.map((node, index) => [node.id, index]));
  const edge_types = ['derived_from', 'implements', 'observes', 'recovers', 'requires', 'verifies'];
  return { ...graph, schema_version: 2, kind: 'GRAPH_INDEXED_EDGES_V2', edge_types,
    source_availability_is_not_completion: true,
    edges: graph.edges.map(edge => [ids.get(edge.from), ids.get(edge.to), edge_types.indexOf(edge.type)]) };
};
const observation = (mode, binding = 'fixture') => ({ mode, read_only: true,
  data: mode === 'graph' ? wireGraph(data.graph) : data[mode],
  ...(mode === 'activity' ? {} : { binding, graph_sha256: 'fixture-graph' }), observed_at: new Date().toISOString() });

test('built MUI viewer renders live observations safely and exposes stale/error states', async t => {
  const directory = await mkdtemp(path.join(process.env.BRIGHTPATH_DASHBOARD_PROBE_DIRECTORY ?? os.tmpdir(), 'brightpath-viewer-build-test-'));
  let viewer, second, actualViewer;
  t.after(async () => {
    await second?.close();
    await viewer?.close();
    await actualViewer?.close();
    await rm(directory, { recursive: true });
  });
  // Exercise the real launch location too: a private copy alone can hide
  // workspace-root package/type resolution that disagrees with portal aliases.
  const actualAssets = await buildAssets(root, path.join(root, 'scripts/masterpiece/dashboard'));
  // A private resolution root lets this test change lookup inputs without
  // mutating the actual installed dependencies used by any concurrent worker.
  const project = path.join(directory, 'project');
  for (const filename of ['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'apps/portal/package.json']) {
    await mkdir(path.dirname(path.join(project, filename)), { recursive: true });
    await copyFile(path.join(root, filename), path.join(project, filename));
  }
  for (const name of ['vite', 'typescript', 'react', 'react-dom', '@mui/material', '@emotion/react',
    '@emotion/styled', '@types/react', '@types/react-dom', '@playwright/test']) {
    const destination = path.join(project, 'apps/portal/node_modules', name);
    await mkdir(path.dirname(destination), { recursive: true });
    await symlink(path.dirname(web.resolve(name + '/package.json')), destination, 'dir');
  }
  for (const filename of ['App.tsx', 'GraphView.tsx', 'model.ts', 'index.html', 'build.mjs', 'server.mjs']) {
    await copyFile(new URL(filename, import.meta.url), path.join(directory, filename));
  }
  const assets = await buildAssets(project, directory);
  let unavailable = false;
  viewer = await startDashboard({ port: 0, assets,
    intervals: { graph: 50, overview: 50, authority: 50 }, collector: async mode => {
      if (unavailable && mode === 'overview') throw new Error('Fixture observation interrupted');
      return observation(mode, mode === 'authority' ? 'old-fixture' : 'fixture');
    } });
  const browser = await attachedBrowser(t);
  actualViewer = await startDashboard({ port: 0, assets: actualAssets,
    collector: async mode => observation(mode) });
  const actualPage = await browser.newPage();
  const actualFailures = [], actualExternal = [];
  actualPage.on('pageerror', error => actualFailures.push(error.message));
  actualPage.on('request', request => {
    if (!request.url().startsWith(actualViewer.url + '/')) actualExternal.push(request.url());
  });
  await actualPage.goto(actualViewer.url);
  await expect(actualPage.getByRole('heading', { name: 'The work, with evidence.' })).toBeVisible();
  await expect(actualPage.getByText('Server renderer artifact:', { exact: false })).toBeVisible();
  const actualRenderer = (await (await fetch(actualViewer.url + '/api/state')).json()).renderer;
  assert.equal(actualRenderer.server_state, 'CURRENT_BUILD');
  assert.equal(actualRenderer.state, 'RELOAD_REQUIRED', 'an operator fetch has no loaded code identity');
  await expect(actualPage.getByText('Reload this page', { exact: false })).toHaveCount(0);
  assert.deepEqual(actualFailures, []);
  assert.deepEqual(actualExternal, []);
  await actualPage.close();
  await actualViewer.close();
  actualViewer = null;
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  const failures = [];
  const external = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('request', req => { if (!req.url().startsWith(viewer.url + '/')) external.push(req.url()); });
  await page.goto(viewer.url);
  // A cold filesystem witness may outlast the bounded HTTP response under
  // suite load; await its existing probe before asserting the settled state.
  assert.equal((await assets.rendererStatus()).state, 'CURRENT_BUILD');
  const initialRenderer = (await (await fetch(viewer.url + '/api/state')).json()).renderer;
  assert.equal(initialRenderer.server_state, 'CURRENT_BUILD');
  assert.match(initialRenderer.server_artifact_sha256, /^[a-f0-9]{64}$/);
  await expect(page.getByText('Loaded renderer input: ' + initialRenderer.input_sha256, { exact: true })).toBeVisible();
  await expect(page.getByText('Server renderer artifact: ' + initialRenderer.server_artifact_sha256, { exact: true })).toBeVisible();
  await expect(page.getByText('Reload this page', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'The work, with evidence.' })).toBeVisible();
  const executiveStatus = page.getByRole('heading', { name: 'Project status at a glance' }).locator('..');
  await expect(executiveStatus).toBeVisible();
  await expect(executiveStatus).toContainText('Not ready for production: the current canonical replay reports 1 blocker.');
  await expect(executiveStatus).toContainText('What is happening now:');
  await expect(executiveStatus).toContainText('The graph is asking for resume handoff for GRAPH-DASHBOARD.');
  await expect(executiveStatus).toContainText('Verified local checks: 1 of 1 currently observed.');
  await expect(executiveStatus).toContainText('The canonical replay reports 1 blocker; the retained history contains 1 retained finding.');
  await expect(executiveStatus).toContainText('No percentage is shown yet because unapproved requirements and unknown effort must not be turned into false precision.');
  await expect(page.getByRole('heading', { name: 'Declared architecture' })).toBeVisible();
  const architectureTable = page.getByRole('table', { name: 'Declared BrightPath architecture' });
  await expect(architectureTable).toBeVisible();
  const architectureRows = [
    ['Public marketing website', 'Next.js 16, React 19, MUI 7', 'TypeScript'],
    ['Administration portal', 'React 18, Vite 7, MUI 7', 'TypeScript'],
    ['Mobile apps — Android and iOS', 'Flutter, Riverpod', 'Dart'],
    ['PWA fallback', 'Same React portal, service worker support', 'TypeScript'],
    ['Backend business API', 'NestJS 11 on Node.js', 'TypeScript'],
    ['Database', 'Supabase-hosted PostgreSQL through Prisma', 'SQL / TypeScript'],
    ['Mobile offline storage', 'Drift over SQLite', 'Dart / SQL'],
    ['Engineering graph', 'Python controller, SQLite evidence store, React/MUI dashboard', 'Python / TypeScript'],
  ];
  const renderedRows = await architectureTable.getByRole('row').all();
  assert.equal(renderedRows.length, architectureRows.length + 1, 'header plus all eight architecture rows');
  for (const [index, expected] of architectureRows.entries()) {
    assert.deepEqual(await renderedRows[index + 1].getByRole('cell').allTextContents(), expected);
  }
  for (const text of [
    'manifest-declared observations from 2026-09-08',
    'not proof of installed or deployed versions',
    'Hosting is Vercel for marketing, portal, and backend — not Render',
    'Supabase provides database, authentication, and file-storage infrastructure',
    'Business data must go through NestJS',
    'clients MUST NOT access the database directly',
    'Backend-owned OpenAPI contracts generate TypeScript and Dart clients',
    'byte transfers may use narrowly scoped backend-issued URLs',
    'Readiness for browser authentication, offline/native/PWA boundaries, and end-to-end orchestration must be assessed separately',
    'does not establish readiness, deployment, or production evidence',
  ]) {
    await expect(page.getByText(text, { exact: false })).toBeVisible();
  }
  await expect(page.getByText('Owner: fixture-engineer', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Astra orchestration' })).toBeVisible();
  await expect(page.getByText('ASTRA-CTO · Graph orchestrator', { exact: true })).toBeVisible();
  await expect(page.getByText('Shared-workspace writers: 1 at a time', { exact: false })).toBeVisible();
  await expect(page.getByText('Declared topology and routing only', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recorded activity — not revalidated' })).toBeVisible();
  await expect(page.getByText('GRAPH-RUNTIME · recorded passed · not revalidated', { exact: true })).toBeVisible();
  await expect(page.getByText('Process group: observed present (identity unverified)', { exact: true })).toBeVisible();
  await expect(page.getByText('Recorded task: GRAPH-COMPLETION', { exact: false })).toBeVisible();
  await expect(page.getByText(data.overview.ownership.summary, { exact: true })).toBeVisible();
  assert.equal(await page.evaluate(() => window.dashboardInjected), undefined);
  await expect(page.getByRole('group', { name: 'Dependency graph' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inspect GRAPH-DASHBOARD', exact: true })).toContainText('RETAINED CURRENT TASK');
  await expect(page.getByRole('button', { name: 'Inspect GRAPH-COMPLETION', exact: true })).not.toContainText('RETAINED CURRENT TASK');
  await page.getByRole('button', { name: 'Inspect GRAPH-DASHBOARD', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Declared gaps: independent evidence')).toBeVisible();
  await page.getByRole('textbox', { name: 'Search nodes' }).fill('COMPLETION');
  await expect(page.getByRole('button', { name: 'Inspect GRAPH-COMPLETION', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inspect GRAPH-DASHBOARD', exact: true })).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Search nodes' }).fill('');
  await expect(page.getByText('Fixture: no qualified anchor')).toBeVisible();
  await expect(page.getByText('stale — source changed').first()).toBeVisible();
  await expect(page.getByText('Test duration: 10m 38s')).toBeVisible();
  await expect(page.getByText('Inverse recovery · closed nonterminally')).toBeVisible();
  await expect(page.getByText('FIXTURE-BLOCKER')).toBeVisible();
  await expect(page.getByText('live elapsed time is unknown.', { exact: false })).toBeVisible();
  if (process.env.BRIGHTPATH_DASHBOARD_SCREENSHOT) {
    await page.screenshot({ path: process.env.BRIGHTPATH_DASHBOARD_SCREENSHOT, fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
  for (const value of [data.overview.ownership.summary,
    'Checkpoint next step: ' + data.overview.ownership.next_action, data.overview.checks[0].reason]) {
    const element = page.getByText(value, { exact: true });
    await expect(element).toBeVisible();
    assert.equal(await element.evaluate(el => {
      const range = document.createRange(); range.selectNodeContents(el);
      const panel = el.closest('section').getBoundingClientRect();
      return [...range.getClientRects()].every(rect => rect.left >= panel.left && rect.right <= panel.right);
    }), true, 'complete retained evidence text must wrap inside the mobile viewport');
  }
  assert.equal(await page.getByRole('group', { name: 'Dependency graph' }).evaluate(svg => {
    const canvas = svg.parentElement;
    canvas.scrollLeft = 100;
    return canvas.scrollWidth > canvas.clientWidth && canvas.scrollLeft > 0;
  }), true, 'the graph retains local horizontal scrolling without overflowing the document');
  unavailable = true;
  await expect(page.getByText('Fixture observation interrupted').first()).toBeVisible({ timeout: 10000 });
  await expect(page.getByText('Owner: fixture-engineer', { exact: false })).toBeVisible();
  // Restart the same built code on the same origin: process identity alone
  // must not require reload. Observe a real post-restart poll before asserting.
  const port = viewer.server.address().port;
  const unchangedAssets = await buildAssets(project, directory);
  assert.equal((await unchangedAssets.rendererStatus()).input_sha256, initialRenderer.input_sha256);
  await viewer.close();
  viewer = await startDashboard({ port, assets: unchangedAssets, collector: async mode => observation(mode) });
  await page.waitForResponse(response => response.url() === viewer.url + '/api/state' && response.ok());
  await expect(page.getByText('Reload this page', { exact: false })).toHaveCount(0);
  await appendFile(path.join(directory, 'model.ts'), '\n// Changed fixture renderer source\n');
  await expect(page.getByText('Viewer build: stale build.', { exact: false })).toBeVisible({ timeout: 10000 });
  const changedRenderer = (await (await fetch(viewer.url + '/api/state')).json()).renderer;
  assert.equal(changedRenderer.server_state, 'STALE_BUILD');
  assert.equal(changedRenderer.server_artifact_sha256, initialRenderer.server_artifact_sha256);
  // Rebuild the source-mutated fixture, then isolate a dependency-only change.
  // The warm Node resolver may still return its cached package, but the running
  // renderer must compare the original filesystem witness and require restart.
  const appPath = path.join(directory, 'App.tsx');
  await writeFile(appPath, (await readFile(appPath, 'utf8')).replace('The work, with evidence.', 'Changed renderer proof.'));
  const rebuiltAssets = await buildAssets(project, directory);
  // Load old in-memory assets after building the replacement, holding its FIRST
  // API request only across the restart (not the potentially lengthy build).
  const firstPollPage = await browser.newPage();
  let releaseFirstPoll, firstPollReady;
  const held = new Promise(resolve => { releaseFirstPoll = resolve; });
  const ready = new Promise(resolve => { firstPollReady = resolve; });
  await firstPollPage.route('**/api/state', async route => { firstPollReady(); await held; await route.continue(); });
  await firstPollPage.goto(viewer.url, { waitUntil: 'domcontentloaded' });
  await ready;
  await expect(firstPollPage.getByRole('heading', { name: 'The work, with evidence.' })).toBeVisible();
  await viewer.close();
  second = await startDashboard({ port, assets: rebuiltAssets,
    intervals: { graph: 50, overview: 50, authority: 50 },
    collector: async mode => observation(mode) });
  releaseFirstPoll();
  const replaced = (await (await fetch(second.url + '/api/state')).json()).renderer;
  assert.equal(replaced.server_state, 'CURRENT_BUILD');
  assert.notEqual(replaced.input_sha256, initialRenderer.input_sha256);
  assert.notEqual(replaced.server_artifact_sha256, initialRenderer.server_artifact_sha256);
  for (const oldPage of [page, firstPollPage]) {
    await expect(oldPage.getByText('Reload this page', { exact: false })).toBeVisible({ timeout: 10000 });
    await expect(oldPage.getByRole('heading', { name: 'The work, with evidence.' })).toBeVisible();
    await expect(oldPage.getByRole('heading', { name: 'Changed renderer proof.' })).toHaveCount(0);
    await expect(oldPage.getByText('Loaded renderer input: ' + initialRenderer.input_sha256, { exact: true })).toBeVisible();
    await expect(oldPage.getByText('Server renderer artifact: ' + replaced.server_artifact_sha256, { exact: true })).toBeVisible();
    // The UI must independently reject a lying CURRENT_BUILD state, not just
    // display the server's mismatch decision. Keep the real differing input.
    await oldPage.route('**/api/state', async route => {
      const response = await route.fetch();
      const payload = await response.json();
      payload.renderer.state = 'CURRENT_BUILD';
      payload.views.overview.value.data.ownership.summary = 'Independent identity response applied';
      await route.fulfill({ response, json: payload });
    });
    const overridden = await oldPage.waitForResponse(response => response.url() === second.url + '/api/state' && response.ok());
    assert.equal((await overridden.json()).renderer.state, 'CURRENT_BUILD');
    await expect(oldPage.getByText('Independent identity response applied', { exact: true })).toBeVisible();
    await expect(oldPage.getByText('Reload this page', { exact: false })).toBeVisible();
    await oldPage.unroute('**/api/state');
    await oldPage.reload();
    await expect(oldPage.getByRole('heading', { name: 'Changed renderer proof.' })).toBeVisible();
    await expect(oldPage.getByText('Loaded renderer input: ' + replaced.input_sha256, { exact: true })).toBeVisible();
    await expect(oldPage.getByText('Server renderer artifact: ' + replaced.server_artifact_sha256, { exact: true })).toBeVisible();
    await expect(oldPage.getByText('Reload this page', { exact: false })).toHaveCount(0);
  }
  const secondPage = await browser.newPage();
  await secondPage.goto(second.url);
  await expect(secondPage.getByRole('heading', { name: 'Changed renderer proof.' })).toBeVisible();
  assert.equal((await (await fetch(second.url + '/api/state')).json()).renderer.server_state, 'CURRENT_BUILD');
  await writeFile(path.join(project, 'apps/portal/node_modules/react.js'), 'module.exports = {shadow:true};');
  await expect(secondPage.getByText('Viewer build: stale build.', { exact: false })).toBeVisible({ timeout: 10000 });
  assert.deepEqual(failures, []);
  assert.deepEqual(external, []);
});
