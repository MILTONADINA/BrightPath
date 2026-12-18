#!/usr/bin/env node
// INV-VERIFY-225: a CI job's local Supabase stack is the job's own.
//
// supabase/config.toml fixes project_id ("BrightPath") and every host port, and
// the Supabase CLI names its containers and volumes after project_id. On the
// self-hosted runners several job slots share one VM network and one Docker
// daemon, so two jobs using the committed config collide on ports, and a job
// can find (and generate types from) a database another job started.
//
// `prepare <workdir>` writes a job-private Supabase workdir instead of editing
// the generated, hand-edit-forbidden supabase/config.toml: a copy of the config
// with a fresh random project_id and a fresh free host port for every *port key,
// plus copies of the migrations and seed it reads. Every later CLI call passes
// `--workdir <workdir>`; the job's always() step stops that project only.
// It never contacts a hosted project: it writes files and asks the OS for ports.
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const PORT_LINE = /^(\s*)([a-z_]*port)(\s*=\s*)(\d+)(\s*(?:#.*)?)$/;
const PROJECT_LINE = /^(\s*project_id\s*=\s*)"[^"]*"(\s*(?:#.*)?)$/;
const SECTION_LINE = /^\s*\[([a-z0-9_.]+)\]\s*(?:#.*)?$/;
// Sections whose port keys are host ports the local stack binds. A port key in
// any other section (for example a future uncommented [auth.email.smtp] port,
// which names a remote server) is refused rather than rewritten, so a new key
// must be classified here before the job can run.
export const LOCAL_BIND_SECTIONS = Object.freeze(['analytics', 'api', 'db', 'db.pooler', 'edge_runtime', 'inbucket', 'studio']);

export function newProjectId(random = randomBytes(6).toString('hex')) {
  return `bp-ci-${random}`;
}

// Rewrite only uncommented `project_id = "..."` and `<key>port = <n>` lines of
// LOCAL_BIND_SECTIONS; any other uncommented port key is refused.
export function rewriteConfig(text, projectId, nextPort) {
  if (!/^bp-ci-[a-z0-9]{6,32}$/.test(projectId)) throw new Error(`invalid job project id: ${projectId}`);
  let projects = 0;
  let section = null;
  const assigned = [];
  const unclassified = [];
  const lines = text.split('\n').map((line) => {
    const header = SECTION_LINE.exec(line);
    if (header) section = header[1];
    const project = PROJECT_LINE.exec(line);
    if (project) {
      projects += 1;
      return `${project[1]}"${projectId}"${project[2]}`;
    }
    const port = PORT_LINE.exec(line);
    if (!port) return line;
    if (!LOCAL_BIND_SECTIONS.includes(section)) {
      unclassified.push(`[${section ?? '(top level)'}] ${port[2]}`);
      return line;
    }
    const fresh = nextPort();
    assigned.push(fresh);
    return `${port[1]}${port[2]}${port[3]}${fresh}${port[5]}`;
  });
  if (projects !== 1) throw new Error(`expected exactly one project_id line, found ${projects}`);
  if (assigned.length === 0) throw new Error('no port keys found in the Supabase config');
  if (new Set(assigned).size !== assigned.length) throw new Error('assigned ports are not unique');
  if (unclassified.length) throw new Error(`port key outside the local-bind sections: ${unclassified.join(', ')}`);
  return { text: lines.join('\n'), ports: assigned };
}

// Hold every listener until all are bound so the OS hands out distinct ports.
export async function freePorts(count) {
  const servers = [];
  try {
    for (let i = 0; i < count; i += 1) {
      const server = createServer();
      await new Promise((ok, fail) => {
        server.once('error', fail);
        server.listen(0, '0.0.0.0', ok);
      });
      servers.push(server);
    }
    return servers.map((server) => server.address().port);
  } finally {
    await Promise.all(servers.map((server) => new Promise((ok) => server.close(ok))));
  }
}

export async function prepare(workdir, { root = ROOT, projectId = newProjectId() } = {}) {
  const target = resolve(workdir);
  if (existsSync(target) && readdirSync(target).length) throw new Error(`workdir is not empty: ${target}`);
  const source = join(root, 'supabase');
  const config = readFileSync(join(source, 'config.toml'), 'utf8');
  const count = config.split('\n').filter((line) => PORT_LINE.test(line)).length; // unclassified keys only over-allocate; rewriteConfig refuses them
  const pool = await freePorts(count);
  const { text, ports } = rewriteConfig(config, projectId, () => pool.shift());
  mkdirSync(join(target, 'supabase'), { recursive: true });
  writeFileSync(join(target, 'supabase/config.toml'), text);
  cpSync(join(source, 'migrations'), join(target, 'supabase/migrations'), { recursive: true });
  cpSync(join(source, 'seed.sql'), join(target, 'supabase/seed.sql'));
  return { workdir: target, projectId, ports };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [command, workdir, ...rest] = process.argv.slice(2);
  if (command !== 'prepare' || !workdir || rest.length) {
    console.error('Usage: node scripts/ci/supabase-job-stack.mjs prepare <empty-workdir>');
    process.exit(2);
  }
  try {
    const result = await prepare(workdir);
    console.log(`PREPARED: ${result.workdir} project_id=${result.projectId} ports=${result.ports.join(',')}`);
  } catch (error) {
    console.error(`supabase-job-stack: ${error.message}`);
    process.exit(1);
  }
}
