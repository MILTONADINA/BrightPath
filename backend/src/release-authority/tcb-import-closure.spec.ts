/**
 * ADR-007 §2 / RELEASE-AUTH-AC-005: the production boot probe measures module
 * bytes (TCB_MODULES). A measured module that value-imports an unmeasured
 * module lets that code change without moving any measurement. This spec
 * parses the relative value imports of every measured module and fails on any
 * target that is neither measured nor in the explicit allowlist below.
 *
 * The allowlist is shrink-only: an entry must still be a real unmeasured
 * import (a stale entry fails), may never name a measured module, and the
 * count of UNMEASURED_TCB_CODE entries may not exceed UNMEASURED_CEILING.
 * Listing a module in TCB_MODULES changes that component's composite digest,
 * which the signed boot policy pins; it needs a new owner receipt, so the
 * debt entries stay until the owner re-signs.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { mkdtempSync } from '../../test/temp-root';
import { DISABLED_PROFILE_STATUSES } from '../auth/account-access-status';
import { measureModules, TCB_MODULES } from './production-boot-probe.helper';

type Status = 'OUTSIDE' | 'UNMEASURED_TCB_CODE';
interface Allowed {
  status: Status;
  reason: string;
}

const OWNER_RECEIPT =
  'Gate/admission logic inside the trust path; listing it moves a pinned component digest, so it waits for an owner receipt (record: fix-release-authority-residuals-20261129).';

/** Shrink-only. Never add an entry without the CTO's review. */
export const ALLOWED_UNMEASURED: Readonly<Record<string, Allowed>> = {
  '../prisma/prisma.service': {
    status: 'OUTSIDE',
    reason: 'Database client wiring; carries no admission decision.',
  },
  '../common/decorators/release-authority-probe.decorator': {
    status: 'OUTSIDE',
    reason:
      'SetMetadata key only; the allow-list it feeds is in the measured gate.',
  },
  '../common/complete-read.helper': {
    status: 'OUTSIDE',
    reason:
      'Generic fail-loud read helper (INV-TRUTH-004); no authority decision.',
  },
  '../common/decorators/skip-subscription.decorator': {
    status: 'OUTSIDE',
    reason: 'Metadata flag for the subscription guard; no release decision.',
  },
  '../auth/supabase.guard': {
    status: 'OUTSIDE',
    reason:
      'Authenticates the detailed health route only; the probes are tenant-data-free.',
  },
  '../auth/roles.guard': {
    status: 'OUTSIDE',
    reason: 'Role check on the detailed health route only.',
  },
  '../auth/roles.decorator': {
    status: 'OUTSIDE',
    reason: 'Role metadata for the detailed health route only.',
  },
  '../cache/cache.service': {
    status: 'OUTSIDE',
    reason:
      'Dependency report of the detailed health route; never read by the probes.',
  },
  '../common/health-database.helper': {
    status: 'OUTSIDE',
    reason: 'Database diagnostics for the detailed health route.',
  },
  '../common/health-deployment.helper': {
    status: 'OUTSIDE',
    reason: 'Deployment identity echo for operators; not an admission input.',
  },
  '../common/validation/response-projection': {
    status: 'OUTSIDE',
    reason: 'Response shaping; carries no decision.',
  },
  '../common/dto/health-status-response.dto': {
    status: 'OUTSIDE',
    reason: 'Response DTO classes.',
  },
  '../common/health-release-authority.helper': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Reports TCB_COMPONENT_UNAVAILABLE readiness (AC-005). ${OWNER_RECEIPT}`,
  },
  '../common/guards/release-admission.guard': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Runs the gate on every request. ${OWNER_RECEIPT}`,
  },
  '../release-activation/release-activation-states': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Activation state machine the CAS engine obeys. ${OWNER_RECEIPT}`,
  },
  'profile-dependency-admission.helper': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Manifest admission check. ${OWNER_RECEIPT}`,
  },
  'profile-policy-admission.helper': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Manifest admission check. ${OWNER_RECEIPT}`,
  },
  'release-authority-cohort-baseline.helper': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Baseline trust read. ${OWNER_RECEIPT}`,
  },
  'release-authority-cohort-read.helper': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Live-activation read feeding the fence. ${OWNER_RECEIPT}`,
  },
  'release-authority-decision.helper': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `The gate's decision function. ${OWNER_RECEIPT}`,
  },
  'release-authority-execution-boundary.helper': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Execution-boundary resolution. ${OWNER_RECEIPT}`,
  },
  'release-authority-revocation.helper': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Key revocation transaction. ${OWNER_RECEIPT}`,
  },
  'release-authority-snapshot-bound.helper': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Live-activation ceiling (fail closed). ${OWNER_RECEIPT}`,
  },
  'release-authority.types': {
    status: 'UNMEASURED_TCB_CODE',
    reason: `Holds RELEASE_AUTHORITY_TCB, the component list itself. ${OWNER_RECEIPT}`,
  },
};

/** Ratchet: may only go down. INV-AUTHZ-195 has no receipt authorizing new debt:
 * account-access-status and its import closure (a leaf) are measured in
 * FENCE_READER_OPERATION_GATE. A changed digest still requires owner admission;
 * this test does not authorize installation or re-sign any policy. */
export const UNMEASURED_CEILING = 12;

const DIR = __dirname;
const measured = new Set(Object.values(TCB_MODULES).flat());

/** Imports through a sibling directory still name the same measured module. */
export function canonicalTcbImport(parent: string, spec: string): string {
  return relative(DIR, resolve(DIR, dirname(parent), spec));
}

function strip(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

/** Relative targets a module imports for runtime (type-only imports erase). */
export function valueImports(source: string): string[] {
  const text = strip(source);
  const out: string[] = [];
  const from =
    /(?:^|\n)\s*(?:import|export)\s+(type\s+)?([^;'"]*?)\s+from\s+'(\.{1,2}\/[^']*)'/g;
  for (const m of text.matchAll(from)) {
    if (m[1]) continue;
    const names = m[2].replace(/[{}]/g, '').split(',');
    const allTypes =
      m[2].trim().startsWith('{') &&
      names.every((n) => !n.trim() || /^type\s/.test(n.trim()));
    if (!allTypes) out.push(m[3]);
  }
  for (const m of text.matchAll(/(?:^|\n)\s*import\s+'(\.{1,2}\/[^']*)'/g))
    out.push(m[1]);
  for (const m of text.matchAll(
    /(?:require|import)\(\s*'(\.{1,2}\/[^']*)'\s*\)/g,
  ))
    out.push(m[1]);
  return out;
}

function unmeasuredImports(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const name of measured) {
    const file = join(DIR, `${name}.ts`);
    const target = (spec: string) => canonicalTcbImport(name, spec);
    for (const spec of valueImports(readFileSync(file, 'utf8'))) {
      const t = target(spec);
      if (measured.has(t)) continue;
      found.set(t, [...(found.get(t) ?? []), name]);
    }
  }
  return found;
}

describe('ADR-007 TCB measurement import closure', () => {
  it('INV-AUTHZ-195 account status bytes and its complete leaf closure are measured by the fence', () => {
    // Exercise the measured leaf's runtime export as well as its source closure.
    // Source spelling alone cannot establish the status contract readers consume.
    for (const status of ['suspended', 'compromised', 'archived', 'disabled']) {
      expect(DISABLED_PROFILE_STATUSES.includes(status)).toBe(true);
    }
    expect(DISABLED_PROFILE_STATUSES.includes('active')).toBe(false);
    expect(Object.isFrozen(DISABLED_PROFILE_STATUSES)).toBe(true);
    const leaf = '../auth/account-access-status';
    const modules = TCB_MODULES.FENCE_READER_OPERATION_GATE;
    expect(modules).toContain(leaf);
    expect(valueImports(readFileSync(join(DIR, `${leaf}.ts`), 'utf8'))).toEqual(
      [],
    );
    const authority = join(
      mkdtempSync(join(tmpdir(), 'account-status-tcb-')),
      'release-authority',
    );
    const ext = extname(__filename);
    for (const name of modules) {
      const target = join(authority, `${name}${ext}`);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(join(DIR, `${name}${ext}`), target);
    }
    const pristine = measureModules(authority, modules);
    expect(pristine).not.toBeNull();
    writeFileSync(
      join(authority, `${leaf}${ext}`),
      'export const DISABLED_PROFILE_STATUSES = [];\n',
    );
    expect(measureModules(authority, modules)).not.toEqual(pristine);
  });

  it('canonicalizes sibling-directory aliases without admitting an unknown module', () => {
    expect(
      canonicalTcbImport(
        '../auth/example',
        '../release-authority/boot-policy-v2.helper',
      ),
    ).toBe('boot-policy-v2.helper');
    expect(
      canonicalTcbImport(
        '../auth/example',
        '../release-authority/not-measured',
      ),
    ).toBe('not-measured');
    expect(canonicalTcbImport('example', '../auth/example')).toBe(
      '../auth/example',
    );
  });
  it('every measured module exists on disk', () => {
    expect(
      [...measured].filter((n) => !existsSync(join(DIR, `${n}.ts`))),
    ).toEqual([]);
  });

  it('a measured module value-imports no unmeasured module outside the allowlist', () => {
    const unlisted = [...unmeasuredImports().entries()]
      .filter(([t]) => !(t in ALLOWED_UNMEASURED))
      .map(([t, by]) => `${t} <- ${by.join(', ')}`);
    expect(unlisted).toEqual([]);
  });

  it('the allowlist is shrink-only: no stale entry, no measured module, ceiling holds', () => {
    const real = unmeasuredImports();
    const stale = Object.keys(ALLOWED_UNMEASURED).filter((t) => !real.has(t));
    expect(stale).toEqual([]);
    expect(
      Object.keys(ALLOWED_UNMEASURED).filter((t) => measured.has(t)),
    ).toEqual([]);
    const debt = Object.values(ALLOWED_UNMEASURED).filter(
      (a) => a.status === 'UNMEASURED_TCB_CODE',
    ).length;
    expect(debt).toBeLessThanOrEqual(UNMEASURED_CEILING);
  });

  it('the parser ignores type-only imports and comments, and sees multi-line value imports', () => {
    const src = [
      "import type { A } from './a';",
      "import { type B } from './b';",
      "import {\n  C,\n  type D,\n} from './c';",
      "// import { E } from './e';",
      "export { F } from '../f';",
      "import './g';",
    ].join('\n');
    expect(valueImports(src)).toEqual(['./c', '../f', './g']);
  });
});
