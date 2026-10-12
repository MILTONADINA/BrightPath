// Reuse installed web dependencies. No dependency install, env file or disk build.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFile, realpath, readdir, lstat, readlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const hash = value => createHash('sha256').update(value).digest('hex');

function requireActive(signal) {
  if (signal?.aborted) throw new Error('Renderer freshness probe cancelled');
}

export async function toolchainWitnessCurrent(witness, { signal } = {}) {
  requireActive(signal);
  if (!Array.isArray(witness) || !witness.length || witness.length > 40000) return false;
  try {
    for (const [kind, filename, expected] of witness) {
      requireActive(signal);
      if (kind === 'absent') {
        try { await lstat(filename); requireActive(signal); return false; }
        catch (error) {
          requireActive(signal);
          if (!['ENOENT', 'ENOTDIR'].includes(error.code)) return false;
        }
      } else if (kind === 'resolve') {
        if (await realpath(filename) !== expected) return false;
      } else if (kind === 'stat') {
        const info = await lstat(filename, { bigint: true });
        const actual = ['ino', 'dev', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(field => String(info[field]));
        if (JSON.stringify(actual) !== JSON.stringify(expected)) return false;
      } else return false;
      requireActive(signal);
    }
    requireActive(signal);
    return true;
  } catch { requireActive(signal); return false; }
}

// Fixed verification toolchain, not a user-selected command or version-only claim.
// Package resolution includes installed optional/peer inputs; missing optional
// inputs are recorded. The local OS/runtime/package resolver is the named TCB.
export async function toolchainIdentity(root) {
  root = await realpath(root);
  const inventory = [];
  const witness = [];
  const fields = ['ino', 'dev', 'mode', 'size', 'mtimeNs', 'ctimeNs'];
  const visited = new Set();
  let bytes = 0;
  async function capture(filename) {
    if (inventory.length > 20000) throw new Error('Dashboard toolchain exceeds its finite file inventory');
    const before = await lstat(filename, { bigint: true });
    witness.push(['stat', filename, fields.map(field => String(before[field]))]);
    if (before.isSymbolicLink()) {
      inventory.push([filename, 'link', await readlink(filename)]);
      const target = await realpath(filename);
      witness.push(['resolve', filename, target]);
      return capture(target);
    }
    if (visited.has(filename)) return;
    visited.add(filename);
    if (before.isDirectory()) {
      const names = (await readdir(filename)).filter(name => name !== 'node_modules').sort();
      inventory.push([filename, 'directory', names]);
      for (const name of names) await capture(path.join(filename, name));
      if (JSON.stringify(names) !== JSON.stringify((await readdir(filename)).filter(name => name !== 'node_modules').sort())) {
        throw new Error('Toolchain directory changed during capture');
      }
    } else if (before.isFile()) {
      bytes += Number(before.size);
      if (bytes > 2 * 1024 ** 3) throw new Error('Dashboard toolchain exceeds its finite byte budget');
      inventory.push([filename, Number(before.mode & 0o7777n), hash(await readFile(filename))]);
    } else throw new Error('Unsupported toolchain file type');
    const after = await lstat(filename, { bigint: true });
    for (const field of fields) {
      if (before[field] !== after[field]) throw new Error('Toolchain changed during capture');
    }
  }
  const packages = new Set();
  async function watchLookup(filename) {
    try {
      const info = await lstat(filename, { bigint: true });
      witness.push(['stat', filename, fields.map(field => String(info[field]))]);
      if (info.isSymbolicLink()) {
        const resolved = await realpath(filename);
        witness.push(['resolve', filename, resolved]);
        const target = await lstat(resolved, { bigint: true });
        witness.push(['stat', resolved, fields.map(field => String(target[field]))]);
      }
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
      witness.push(['absent', filename, null]);
    }
  }
  async function dependency(name, from, optional = false) {
    const resolver = createRequire(from);
    let entry = null;
    try { entry = resolver.resolve(name); }
    catch (error) {
      // Type-only and subpath-only packages can have no executable root entry.
      if (!['MODULE_NOT_FOUND', 'ERR_PACKAGE_PATH_NOT_EXPORTED'].includes(error.code)) throw error;
    }
    let manifest;
    for (const folder of resolver.resolve.paths(name) ?? []) {
      // A missing manifest alone does not witness absence: Node can resolve
      // NAME.js or NAME/index.js. Directory changes must invalidate warm reuse.
      await watchLookup(folder);
      for (let index = 1; index <= name.split('/').length; index++) {
        await watchLookup(path.join(folder, ...name.split('/').slice(0, index)));
      }
      const candidate = path.join(folder, name, 'package.json');
      try {
        await lstat(candidate);
        witness.push(['resolve', candidate, await realpath(candidate)]);
        manifest = candidate; break;
      } catch (error) {
        if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
        witness.push(['absent', candidate, null]);
      }
    }
    if (!manifest) {
      if (entry !== null) throw new Error('Manifestless Node dependency resolution is unsupported: ' + name);
      if (!optional) throw new Error('Required dashboard toolchain dependency is missing: ' + name);
      inventory.push([from, 'absent optional dependency', name]);
      return;
    }
    const resolved = await realpath(manifest);
    if (entry !== null) {
      entry = await realpath(entry);
      if (!entry.startsWith(path.dirname(resolved) + path.sep)) {
        throw new Error('Node entry shadows or escapes its declared package: ' + name);
      }
      witness.push(['resolve', resolver.resolve(name), entry]);
    }
    inventory.push([from, 'dependency', name, manifest, resolved, entry]);
    if (packages.has(resolved)) return;
    packages.add(resolved);
    if (packages.size > 512) throw new Error('Dashboard toolchain exceeds its finite package inventory');
    const raw = await readFile(resolved, 'utf8');
    const pkg = JSON.parse(raw);
    await capture(path.dirname(resolved));
    if (raw !== await readFile(resolved, 'utf8')) throw new Error('Dependency manifest changed during capture');
    const required = pkg.dependencies ?? {};
    const optionalNames = pkg.optionalDependencies ?? {};
    const peers = pkg.peerDependencies ?? {};
    for (const child of [...new Set([...Object.keys(required), ...Object.keys(optionalNames), ...Object.keys(peers)])].sort()) {
      await dependency(child, resolved, Object.hasOwn(optionalNames, child)
        || (!Object.hasOwn(required, child) && pkg.peerDependenciesMeta?.[child]?.optional === true));
    }
  }
  const manifest = path.join(root, 'apps/portal/package.json');
  for (const name of ['vite', 'typescript', 'react', 'react-dom', '@mui/material',
    '@emotion/react', '@emotion/styled', '@types/react', '@types/react-dom', '@playwright/test']) {
    await dependency(name, manifest);
  }
  for (const relative of ['package.json', 'apps/portal/package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml']) {
    await capture(path.join(root, relative));
  }
  const node = await realpath(process.execPath);
  await capture(node);
  const web = createRequire(manifest);
  const browserPath = web('@playwright/test').chromium.executablePath();
  const browser = await realpath(browserPath);
  witness.push(['resolve', browserPath, browser]);
  // Include browser resources/libraries, not only its thin launcher executable.
  let browserRoot = path.dirname(browser);
  while (!/^chromium-\d+$/.test(path.basename(browserRoot))) {
    if (path.dirname(browserRoot) === browserRoot) throw new Error('Unknown installed Chromium layout');
    browserRoot = path.dirname(browserRoot);
  }
  await capture(browserRoot);
  const uniqueWitness = new Map();
  for (const item of witness) {
    const key = JSON.stringify(item.slice(0, 2));
    const previous = uniqueWitness.get(key);
    if (previous && JSON.stringify(previous) !== JSON.stringify(item)) {
      throw new Error('Toolchain lookup changed during capture');
    }
    uniqueWitness.set(key, item);
  }
  return { schema_version: 1, node, node_version: process.version, browser,
    platform: process.platform, architecture: process.arch,
    packages: packages.size, entries: inventory.length,
    sha256: hash(JSON.stringify(inventory)), witness: [...uniqueWitness.values()] };
}
async function rendererSource(directory, signal) {
  const sources = [];
  for (const name of ['App.tsx', 'GraphView.tsx', 'model.ts', 'index.html', 'build.mjs', 'server.mjs']) {
    requireActive(signal);
    sources.push([name, hash(await readFile(path.join(directory, name), { signal }))]);
    requireActive(signal);
  }
  return hash(JSON.stringify(sources));
}

export async function buildAssets(root, directory = fileURLToPath(new URL('.', import.meta.url))) {
  // Rollup resolves its HTML entry; its root must use the same real path on macOS.
  directory = await realpath(directory);
  root = await realpath(root);
  const source = await rendererSource(directory);
  const toolchain = await toolchainIdentity(root);
  const input = hash(JSON.stringify(['brightpath-renderer-input-v1', source, toolchain.sha256]));
  const web = createRequire(path.join(root, 'apps/portal/package.json'));
  const { build } = await import(pathToFileURL(web.resolve('vite')).href);
  const ts = web('typescript');
  const options = { noEmit: true, strict: true, skipLibCheck: true, esModuleInterop: true,
    jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [], lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'] };
  const host = ts.createCompilerHost(options);
  host.resolveModuleNames = (names, containing) => names.map(name => {
    // Dashboard bare imports must use the same portal package boundary as the
    // runtime aliases. Local-first resolution here admits unrelated root React
    // typings; a copied test directory can conceal that production-build error.
    // Dependency declarations and relative imports keep their own package scope.
    const origin = containing.startsWith(directory + path.sep)
      && !name.startsWith('.') && !path.isAbsolute(name)
      ? path.join(root, 'apps/portal/src/dashboard-typecheck.tsx') : containing;
    return ts.resolveModuleName(name, origin, options, host).resolvedModule;
  });
  const program = ts.createProgram(['App.tsx', 'GraphView.tsx', 'model.ts'].map(name => path.join(directory, name)), options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) {
    throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCanonicalFileName: name => name, getCurrentDirectory: () => root, getNewLine: () => '\n',
    }));
  }
  const alias = Object.fromEntries(['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled']
    .map(name => [name, path.dirname(web.resolve(`${name}/package.json`))]));
  const result = await build({ root: directory, configFile: false, envDir: false, publicDir: false,
    define: { __BRIGHTPATH_RENDERER_INPUT__: JSON.stringify(input) },
    logLevel: 'warn', resolve: { alias }, esbuild: { jsx: 'automatic' },
    build: { write: false, minify: true, sourcemap: false, emptyOutDir: false,
      rollupOptions: { input: path.join(directory, 'index.html') } } });
  const outputs = Array.isArray(result) ? result.flatMap(item => item.output) : result.output;
  const assets = new Map();
  for (const item of outputs) {
    const name = '/' + item.fileName;
    const body = item.type === 'chunk' ? item.code : item.source;
    const type = name.endsWith('.html') ? 'text/html; charset=utf-8'
      : name.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8';
    assets.set(name === '/index.html' ? '/' : name, { body, type });
  }
  if (!assets.has('/')) throw new Error('Dashboard HTML was not built');
  if (source !== await rendererSource(directory)) throw new Error('Renderer source changed during build');
  // Node caches successful module resolution. Compare the original filesystem
  // witnesses, not a second in-process resolve that can miss a new shadow file.
  if (!await toolchainWitnessCurrent(toolchain.witness)) throw new Error('Renderer toolchain changed during build');
  const artifact = hash(JSON.stringify([...assets].sort(([a], [b]) => a.localeCompare(b))
    .map(([route, item]) => [route, item.type, hash(item.body)])));
  let latest;
  let pending;
  assets.rendererStatus = signal => {
    requireActive(signal);
    if (pending) return pending;
    if (latest && Date.now() - Date.parse(latest.checked_at) < 5000) return Promise.resolve(latest);
    // One refresh shared by HTTP requests; cancellation cannot publish a false fresh state.
    pending = (async () => {
      let state;
      try {
        state = source === await rendererSource(directory, signal)
          && await toolchainWitnessCurrent(toolchain.witness, { signal }) ? 'CURRENT_BUILD' : 'STALE_BUILD';
        requireActive(signal);
      } catch (error) {
        requireActive(signal);
        state = 'UNAVAILABLE';
      }
      requireActive(signal);
      latest = { state, checked_at: new Date().toISOString(), source_sha256: source,
        toolchain_sha256: toolchain.sha256, input_sha256: input, artifact_sha256: artifact };
      return latest;
    })().finally(() => { pending = null; });
    return pending;
  };
  return assets;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.length !== 4 || process.argv[2] !== '--toolchain') {
    throw new Error('Only the fixed --toolchain ROOT observation is supported');
  }
  console.log(JSON.stringify(await toolchainIdentity(process.argv[3])));
}
