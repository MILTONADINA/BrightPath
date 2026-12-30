// INV-SEC-264 (SEC-125): intentionally closed Dockerfile grammar at the
// removal boundary. A new filesystem instruction requires review, not guessing.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const dockerfiles = ['backend/Dockerfile', 'backend/Dockerfile.selfhost',
  'deploy/selfhost/provider-edge/Dockerfile', 'Dockerfile'];
export const exemptDockerfiles = {
  'apps/portal/Dockerfile': 'Final stage is nginx; Node is used only in build stages.',
  'apps/portal/Dockerfile.e2e': 'Test-only Playwright image, not a shipped product runtime.',
  'scripts/ops/runner/Dockerfile': 'CI runner, never shipped as a product runtime.',
};

export function trackedDockerfiles() {
  return execFileSync('git', ['ls-files', '-z'], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8', maxBuffer: 256 * 1024 * 1024,
  })
    .split('\0').filter(file => /(^|\/)Dockerfile[^/]*$/.test(file) && !file.endsWith('.dockerignore'));
}

export function assertDockerfileClassification(tracked) {
  const classified = [...dockerfiles, ...Object.keys(exemptDockerfiles)];
  for (const file of tracked) {
    if (!classified.includes(file)) throw new Error(`Unclassified Dockerfile: ${file}`);
  }
  for (const file of classified) {
    if (!tracked.includes(file)) throw new Error(`Classified Dockerfile is not tracked: ${file}`);
  }
  if (new Set(classified).size !== classified.length) throw new Error('Duplicate Dockerfile classification');
}
const base = 'node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4';
const removal = 'rm -r /usr/local/lib/node_modules/npm '
  + '&& rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /usr/local/bin/pnpm /usr/local/bin/pnpx '
  + '&& for path in /usr/local/lib/node_modules/corepack /usr/local/lib/node_modules/yarn /usr/local/lib/node_modules/pnpm /opt/yarn*; do if [ -e "$path" ]; then rm -r "$path"; fi; done';

export function instructions(text) {
  return text.split('\n').filter(line => !/^\s*#/.test(line)).join('\n')
    .replace(/\\\s*\n/g, ' ').split('\n').map(line => line.trim()).filter(Boolean)
    .map(line => {
      const match = /^([A-Z]+)\s+(.+)$/i.exec(line);
      if (!match) throw new Error(`Unparsed Dockerfile instruction: ${line}`);
      return { op: match[1].toUpperCase(), value: match[2].replace(/\s+/g, ' ') };
    });
}

export function assertRuntimeToolchain(text) {
  const parsed = instructions(text);
  const aliases = new Set();
  let runtime = -1;
  for (const [index, instruction] of parsed.entries()) {
    if (instruction.op !== 'FROM') continue;
    const match = /^(\S+)(?: AS ([\w-]+))?$/i.exec(instruction.value);
    if (!match) throw new Error('Unparsed FROM');
    if (match[1] !== base && !aliases.has(match[1].toLowerCase())) {
      throw new Error(`Unapproved or unpinned base: ${match[1]}`);
    }
    if (match[2]) aliases.add(match[2].toLowerCase());
    runtime = index;
  }
  if (runtime < 0) throw new Error('Missing runtime stage');
  const final = parsed.slice(runtime + 1);
  for (const instruction of final) {
    if (['CMD', 'ENTRYPOINT', 'HEALTHCHECK'].includes(instruction.op)
        && /\b(?:npm|npx|corepack|yarn|yarnpkg|pnpm|pnpx)\b/i.test(instruction.value)) {
      throw new Error('Runtime invocation requires a package manager');
    }
  }
  const cleanup = final.findIndex(i => i.op === 'RUN' && i.value === removal);
  if (cleanup < 0) throw new Error('Runtime package-manager removal missing or incomplete');
  for (const instruction of final.slice(cleanup + 1)) {
    // ENV, WORKDIR, ONBUILD, VOLUME, SHELL and unknown instructions are not
    // harmless here: they can restore/expose managers or change execution.
    if (!['USER', 'EXPOSE', 'HEALTHCHECK', 'CMD', 'ENTRYPOINT', 'LABEL', 'STOPSIGNAL'].includes(instruction.op)) {
      throw new Error(`Instruction after runtime removal: ${instruction.op}`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tracked = trackedDockerfiles();
  assertDockerfileClassification(tracked);
  console.log(`PASS Dockerfile classification: ${tracked.length} tracked; ${dockerfiles.length} CHECKED; ${Object.keys(exemptDockerfiles).length} EXEMPT`);
  for (const file of dockerfiles) {
    assertRuntimeToolchain(readFileSync(file, 'utf8'));
    console.log(`PASS ${file}: pinned Node 24 stages; terminal runtime toolchain removal`);
  }
}
