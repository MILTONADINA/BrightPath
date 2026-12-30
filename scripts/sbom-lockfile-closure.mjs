/**
 * Feature 80 FR-022 / O-80-6 (INV-SEC-068): the production dependency closure of
 * one deployable surface, read straight from its COMMITTED lockfile, and the
 * comparison of an SBOM's components against it.
 *
 * This is deliberately independent of the SBOM generators: it walks the lockfile
 * graph itself (pnpm-lock.yaml v9 importers + snapshots; npm package-lock.json
 * v2/v3 node_modules resolution) from the surface's production roots. The
 * generator output is then accepted only when it covers that closure: a package
 * every production install contains that the SBOM omits fails as
 * SBOM_COMPONENT_MISSING, and an SBOM component the surface's lockfile graph
 * cannot reach at all (absent from the lockfile, or only reachable through
 * devDependencies) fails as SBOM_COMPONENT_UNKNOWN. A component is identified by
 * `name@version`.
 */

/** Strip YAML single/double quotes from a pnpm-lock key or scalar. */
const unquote = (s) => {
  const t = s.trim();
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) return t.slice(1, -1);
  return t;
};

/** `name@1.2.3(peer@x)` -> `name@1.2.3` (pnpm peer-resolution suffix removed). */
export const stripPeers = (ref) => {
  const i = ref.indexOf('(');
  return i < 0 ? ref : ref.slice(0, i);
};

/** Split `name@version` where name may be scoped (`@scope/name@version`). */
export function splitNameVersion(id) {
  const at = id.lastIndexOf('@');
  if (at <= 0) return null;
  return { name: id.slice(0, at), version: id.slice(at + 1) };
}

const PROD_SECTIONS = new Set(['dependencies', 'optionalDependencies']);

/**
 * Minimal reader for the machine-written pnpm-lock.yaml v9 layout. Returns
 * { importers: { path: { section: { name: version } } },
 *   snapshots: { key: { section: { name: ref } } },
 *   peers: { 'name@version': { all: Set(peer names), optional: Set(optional peer names) } } }.
 * Unknown structure throws rather than yielding a short closure.
 */
export function parsePnpmLock(text) {
  if (!/^lockfileVersion: '9\.\d+'/m.test(text)) throw new Error('pnpm-lock.yaml is not lockfileVersion 9');
  const importers = {};
  const snapshots = {};
  const peers = {};
  let top = null;
  let entry = null;
  let section = null;
  let dep = null;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    const indent = raw.match(/^ */)[0].length;
    const line = raw.trim();
    if (indent === 0) {
      top = line.replace(/:.*$/, '');
      entry = section = dep = null;
      continue;
    }
    if (top === 'importers') {
      if (indent === 2) {
        entry = importers[unquote(line.replace(/:$/, ''))] = {};
        section = dep = null;
      } else if (indent === 4 && entry) {
        section = line.replace(/:$/, '');
        entry[section] = entry[section] ?? {};
        dep = null;
      } else if (indent === 6 && section) {
        dep = unquote(line.replace(/:$/, ''));
      } else if (indent === 8 && dep && line.startsWith('version:')) {
        entry[section][dep] = unquote(line.slice('version:'.length));
      }
    } else if (top === 'packages') {
      if (indent === 2) {
        entry = peers[unquote(line.replace(/:( \{\})?$/, ''))] = { all: new Set(), optional: new Set() };
        section = dep = null;
      } else if (indent === 4 && entry) {
        section = line.replace(/:.*$/, '');
        dep = null;
      } else if (indent === 6 && (section === 'peerDependencies' || section === 'peerDependenciesMeta')) {
        const m = line.match(/^('[^']+'|"[^"]+"|[^:\s]+):/);
        if (!m) throw new Error(`unreadable pnpm-lock peer line: ${line}`);
        dep = unquote(m[1]);
        if (section === 'peerDependencies') entry.all.add(dep);
      } else if (indent === 8 && section === 'peerDependenciesMeta' && dep && /^optional:\s*true$/.test(line)) {
        entry.optional.add(dep);
      }
    } else if (top === 'snapshots') {
      if (indent === 2) {
        entry = snapshots[unquote(line.replace(/:( \{\})?$/, ''))] = {};
        section = null;
      } else if (indent === 4 && entry) {
        const m = line.match(/^([A-Za-z]+):\s*(.*)$/);
        section = m ? m[1] : null;
        if (section) entry[section] = entry[section] ?? {};
      } else if (indent === 6 && section && PROD_SECTIONS.has(section)) {
        const m = line.match(/^('[^']+'|"[^"]+"|[^:\s]+):\s*(.+)$/);
        if (!m) throw new Error(`unreadable pnpm-lock snapshot dependency line: ${line}`);
        entry[section][unquote(m[1])] = unquote(m[2]);
      }
    }
  }
  return { importers, snapshots, peers };
}

/**
 * Production closure (dependencies + optionalDependencies, transitively) of one
 * pnpm workspace importer. Workspace `link:` dependencies are followed into the
 * linked importer's production dependencies; the link itself is not a registry
 * component.
 *
 * Returns { required, reachable }:
 *   required   regular, optional and REQUIRED-peer edges only. Every package here
 *              is installed by a production install, so an SBOM must list it.
 *   reachable  additionally follows OPTIONAL-peer edges. Whether pnpm installs an
 *              optional peer in a production install depends on whether another
 *              production path provides it, so it may or may not be listed; a
 *              component outside this set is not part of the surface at all.
 */
export function pnpmProductionClosure(text, importerPath) {
  const lock = parsePnpmLock(text);
  return { required: pnpmWalk(lock, importerPath, false), reachable: pnpmWalk(lock, importerPath, true) };
}

function pnpmWalk({ importers, snapshots, peers }, importerPath, followOptionalPeers) {
  if (!importers[importerPath]) throw new Error(`pnpm-lock.yaml has no importer ${importerPath}`);
  const out = new Set();
  const seenImporters = new Set();
  const seenSnapshots = new Set();
  const queue = [];
  const visitImporter = (p) => {
    if (seenImporters.has(p)) return;
    seenImporters.add(p);
    const imp = importers[p];
    if (!imp) throw new Error(`pnpm-lock.yaml link to unknown importer ${p}`);
    for (const s of PROD_SECTIONS)
      for (const [name, version] of Object.entries(imp[s] ?? {})) {
        if (version.startsWith('link:')) {
          const target = joinPosix(p, version.slice('link:'.length));
          visitImporter(target);
        } else queue.push(snapshotKey(name, version));
      }
  };
  visitImporter(importerPath);
  while (queue.length) {
    const key = queue.pop();
    if (seenSnapshots.has(key)) continue;
    seenSnapshots.add(key);
    const snap = snapshots[key];
    if (!snap) throw new Error(`pnpm-lock.yaml has no snapshot ${key}`);
    const id = stripPeers(key);
    out.add(id);
    const declaredPeers = peers[id];
    if (!declaredPeers) throw new Error(`pnpm-lock.yaml has no packages entry ${id}`);
    for (const s of PROD_SECTIONS)
      for (const [name, ref] of Object.entries(snap[s] ?? {})) {
        if (!followOptionalPeers && declaredPeers.optional.has(name)) continue;
        if (ref.startsWith('link:')) throw new Error(`unexpected link dependency ${name} in snapshot ${key}`);
        queue.push(snapshotKey(name, ref));
      }
  }
  return out;
}

/** A dependency ref is either `1.2.3(peers)` or an alias `real-name@1.2.3(peers)`. */
function snapshotKey(name, ref) {
  const bare = stripPeers(ref);
  return /^(@[^/]+\/)?[^@]+@/.test(bare) && !/^\d/.test(bare) ? ref : `${name}@${ref}`;
}

function joinPosix(base, rel) {
  const parts = base.split('/').filter(Boolean);
  for (const seg of rel.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg && seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

/**
 * Production closure of an npm package-lock.json (v2/v3 `packages` map) using
 * Node's resolution walk over the lockfile's node_modules paths, from the root
 * package's dependencies, optionalDependencies and peerDependencies (never its
 * devDependencies). A missing non-optional edge throws (the lockfile cannot be
 * resolved); a missing optional or optional-peer edge is skipped, as npm
 * installs it. Returns { required, reachable } with the same meaning as
 * pnpmProductionClosure: `reachable` also follows optional-peer edges.
 */
export function npmProductionClosure(lock) {
  return { required: npmWalk(lock, false), reachable: npmWalk(lock, true) };
}

function npmWalk(lock, followOptionalPeers) {
  const pkgs = lock?.packages;
  if (!pkgs || typeof pkgs !== 'object' || !pkgs['']) throw new Error('package-lock.json has no packages[""] root (lockfileVersion >= 2 required)');
  const out = new Set();
  const seen = new Set();
  const resolve = (from, name) => {
    let dir = from;
    for (;;) {
      const candidate = dir ? `${dir}/node_modules/${name}` : `node_modules/${name}`;
      if (pkgs[candidate]) return candidate;
      if (!dir) return null;
      const i = dir.lastIndexOf('/node_modules/');
      dir = i < 0 ? '' : dir.slice(0, i);
    }
  };
  const edges = (entry) => {
    const list = [];
    for (const n of Object.keys(entry.dependencies ?? {})) list.push([n, false]);
    for (const n of Object.keys(entry.optionalDependencies ?? {})) list.push([n, true]);
    for (const n of Object.keys(entry.peerDependencies ?? {})) {
      const optionalPeer = Boolean(entry.peerDependenciesMeta?.[n]?.optional);
      if (!optionalPeer || followOptionalPeers) list.push([n, optionalPeer]);
    }
    return list;
  };
  const stack = [''];
  while (stack.length) {
    const at = stack.pop();
    if (seen.has(at)) continue;
    seen.add(at);
    let entry = pkgs[at];
    if (entry.link) {
      const target = entry.resolved;
      if (!pkgs[target]) throw new Error(`package-lock.json link ${at} -> ${target} is unresolved`);
      stack.push(target);
      continue;
    }
    if (at) {
      const name = entry.name ?? at.slice(at.lastIndexOf('node_modules/') + 'node_modules/'.length);
      out.add(`${name}@${entry.version}`);
    }
    for (const [name, optional] of edges(entry)) {
      const target = resolve(at, name);
      if (!target) {
        if (optional) continue;
        throw new Error(`package-lock.json cannot resolve ${name} from ${at || '<root>'}`);
      }
      stack.push(target);
    }
    entry = null;
  }
  return out;
}

/** name@version of a CycloneDX component, from its purl (authoritative) or group/name/version. */
export function componentId(c) {
  const purl = typeof c?.purl === 'string' ? c.purl : null;
  if (purl) {
    const m = purl.match(/^pkg:npm\/([^?#]+)/);
    if (m) {
      const decoded = decodeURIComponent(m[1]);
      const at = decoded.lastIndexOf('@');
      if (at > 0) return decoded;
    }
  }
  if (!c?.name || !c?.version) return null;
  return `${c.group ? `${c.group}/` : ''}${c.name}@${c.version}`;
}

/** Every component of a CycloneDX document, nested components included. */
export function flattenComponents(doc) {
  const out = [];
  const walk = (list) => {
    for (const c of Array.isArray(list) ? list : []) {
      out.push(c);
      walk(c.components);
    }
  };
  walk(doc?.components);
  return out;
}

/**
 * Compare an SBOM with a lockfile closure { required, reachable }. Returns null
 * when required ⊆ components ⊆ reachable, otherwise { rule, detail } naming the
 * first few offending components.
 */
export function closureMismatch(doc, { required, reachable }) {
  // Corpus floor (gate [35]): a lockfile closure that resolved to nothing is a
  // failed read, not a surface with nothing to cover. Every shipped surface has
  // production dependencies, so an empty closure may never certify an SBOM.
  const requiredIds = [...required];
  if (requiredIds.length === 0) return { rule: 'SBOM_CLOSURE_EMPTY', detail: 'the lockfile production closure is empty' };
  const ids = new Set();
  for (const c of flattenComponents(doc)) {
    const id = componentId(c);
    if (!id) return { rule: 'SBOM_COMPONENT_UNIDENTIFIED', detail: JSON.stringify(c?.name ?? c) };
    ids.add(id);
  }
  const missing = requiredIds.filter((id) => !ids.has(id)).sort();
  if (missing.length) return { rule: 'SBOM_COMPONENT_MISSING', detail: `${missing.length}: ${missing.slice(0, 5).join(', ')}` };
  const unknown = [...ids].filter((id) => !reachable.has(id)).sort();
  if (unknown.length) return { rule: 'SBOM_COMPONENT_UNKNOWN', detail: `${unknown.length}: ${unknown.slice(0, 5).join(', ')}` };
  return null;
}
