/**
 * RLS policy contract — re-derived from the migration DDL.
 *
 * WHAT THIS FILE USED TO BE. 712 lines whose only import was vitest. It built
 * `createMockSupabaseClient()` in-file over a `mockDatabase` array, and the
 * mock's own `applyRLSFilter()` implemented the organization_id filter; every
 * "tenant isolation" test then asserted that that filter had filtered. Subject
 * and object were the same object literal, so no product code, no policy and no
 * database was exercised — the suite could not fail, and could not have caught
 * a dropped policy, a disabled table, or a `USING (true)` escape hatch. Two
 * "RLS Performance" tests were worse still: one asserted that a hand-written
 * mock `rpc()` returned the string "Index Scan", the other timed that mock and
 * asserted it took under 500ms.
 *
 * WHAT IT IS NOW. A portal unit test cannot query the production database, so
 * it cannot observe RLS actually rejecting a row — the honest subject is the
 * DDL that DECLARES the policies, which lives in this repository. This file
 * parses that DDL (supabase/migrations, plus the vendored baseline and applied
 * DDL under backend/prisma) and replays every
 * `ENABLE/DISABLE ROW LEVEL SECURITY`, `CREATE POLICY` and `DROP POLICY`
 * statement IN SOURCE ORDER to reconstruct the declared end state. It then
 * asserts, for each tenant-confidential table, that RLS is enabled and that the
 * read policy's USING clause is scoped by `tenant_id = public.get_user_tenant_id()`.
 * Pattern borrowed from backend/src/academic/live-cascade-children.helper.spec.ts,
 * which re-derives the cascade set from the same DDL.
 *
 * WHAT ENFORCES THE INVARIANT AT RUNTIME — none of it is this file:
 *   - PostgreSQL itself, from the policies declared at
 *     backend/prisma/applied-ddl.sql:874-890 (students) and its neighbours.
 *   - .github/workflows/schema-validation.yml `advisor-gate`, which runs
 *     scripts/check-supabase-advisor.mjs against the LIVE project and fails on
 *     any ERROR-level advisor finding (rls_disabled_in_public is one).
 *   - The NestJS backend, which connects as service_role and therefore BYPASSES
 *     RLS — its explicit `tenant_id` in every WHERE is the only isolation on
 *     that path, and it is tested by the backend suite, not here.
 * This file guards one specific way that story can silently rot: a migration
 * that drops, weakens or never writes a policy.
 *
 * LIMIT, STATED PLAINLY. The parser reads LITERAL DDL only. Policies built
 * dynamically (`EXECUTE format('CREATE POLICY %I ...')`) are invisible to it,
 * so tables whose policies are rebuilt that way are excluded from the static
 * list below and covered by `the dynamic role-gate migration` suite instead.
 */

import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// ── locating the DDL ────────────────────────────────────────────────────────

/**
 * The repo root. `import.meta.url` is not a file: URL under Vite's transform,
 * so this is derived from the working directory, which is apps/portal when
 * vitest runs from the package and the repo root when invoked from there.
 */
function resolveRepoRoot(): string {
  const candidates = [
    path.resolve(process.cwd(), '..', '..'), // cwd = apps/portal
    process.cwd(), // cwd = repo root
  ];
  for (const candidate of candidates) {
    if (
      existsSync(path.join(candidate, 'supabase', 'migrations')) ||
      existsSync(path.join(candidate, 'backend', 'prisma'))
    ) {
      return candidate;
    }
  }
  return candidates[0];
}

const REPO_ROOT = resolveRepoRoot();

interface DdlSource {
  label: string;
  files: string[];
}

/**
 * Every DDL source, oldest first. `supabase/migrations` is listed LAST and in
 * filename order because it is the canonical, chronological contract: replaying
 * it after the vendored copies means the final state is the state after the
 * full chronological replay, whatever the earlier chunks said.
 */
function resolveDdlSources(includePendingMigrations = true): DdlSource[] {
  const sources: DdlSource[] = [];

  const baseline = path.join(
    REPO_ROOT,
    'backend',
    'prisma',
    'migrations',
    '0_baseline',
    'migration.sql',
  );
  if (existsSync(baseline)) {
    sources.push({
      label: 'backend/prisma/migrations/0_baseline/migration.sql',
      files: [baseline],
    });
  }

  const applied = path.join(REPO_ROOT, 'backend', 'prisma', 'applied-ddl.sql');
  if (existsSync(applied)) {
    sources.push({
      label: 'backend/prisma/applied-ddl.sql',
      files: [applied],
    });
  }

  const migrations = path.join(REPO_ROOT, 'supabase', 'migrations');
  if (includePendingMigrations && existsSync(migrations)) {
    sources.push({
      label: 'supabase/migrations',
      files: readdirSync(migrations)
        .filter((f) => f.endsWith('.sql'))
        .sort()
        .map((f) => path.join(migrations, f)),
    });
  }

  return sources;
}

const APPLIED_SOURCES = resolveDdlSources(false);
const APPLIED_DDL = APPLIED_SOURCES.flatMap((source) => source.files).map((file) =>
  readFileSync(file, 'utf8'),
);
const SOURCES = resolveDdlSources(true);
const DDL = SOURCES.flatMap((s) => s.files).map((f) => readFileSync(f, 'utf8'));

// ── parsing ─────────────────────────────────────────────────────────────────

interface Policy {
  name: string;
  table: string;
  /** ALL when the statement omits `FOR`, exactly as PostgreSQL defaults. */
  command: 'ALL' | 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE';
  roles: string;
  using: string | null;
  check: string | null;
}

interface RlsState {
  /** table → last ENABLE (true) / DISABLE (false) seen. */
  rlsEnabled: Map<string, boolean>;
  /** table → policy name → policy, after DROP POLICY statements are applied. */
  policies: Map<string, Map<string, Policy>>;
}

/**
 * Index of the `;` that ends the statement starting at `from`, skipping
 * semicolons inside parentheses, string literals, quoted identifiers and
 * comments. A policy predicate routinely contains both.
 */
function statementEnd(sql: string, from: number): number {
  let depth = 0;
  let inString = false;
  let inQuotedIdent = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = from; i < sql.length; i++) {
    const c = sql[i];
    const n = sql[i + 1];
    if (inLineComment) {
      if (c === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (c === '*' && n === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inString) {
      if (c === "'") {
        if (n === "'") i++;
        else inString = false;
      }
      continue;
    }
    if (inQuotedIdent) {
      if (c === '"') inQuotedIdent = false;
      continue;
    }
    if (c === '-' && n === '-') {
      inLineComment = true;
      i++;
      continue;
    }
    if (c === '/' && n === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (c === "'") {
      inString = true;
      continue;
    }
    if (c === '"') {
      inQuotedIdent = true;
      continue;
    }
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ';' && depth <= 0) return i;
  }
  return sql.length;
}

/** The text inside the parenthesis group that opens at `openIndex`. */
function balancedGroup(text: string, openIndex: number): string | null {
  let depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    else if (c === ')') {
      depth--;
      if (depth === 0) return text.slice(openIndex + 1, i);
    }
  }
  return null;
}

/**
 * Replay the RLS-relevant DDL and return the declared end state.
 *
 * Statements are collected with their source offset and replayed IN ORDER
 * within each chunk, because the repo's own idiom is
 * `DROP POLICY IF EXISTS x; CREATE POLICY x ...;` — a drop-then-re-add. Two
 * independent passes (every CREATE, then every DROP) would delete the policy
 * that the re-add had just installed and report the table unprotected.
 * `ON DELETE`-style name matching is deliberately avoided: the predicate TEXT
 * is read, never the policy name, because a name proves nothing about scope.
 */
function parseRlsDdl(chunks: string[]): RlsState {
  const rlsEnabled = new Map<string, boolean>();
  const policies = new Map<string, Map<string, Policy>>();

  type Statement =
    | { at: number; kind: 'rls'; table: string; enable: boolean }
    | { at: number; kind: 'create'; name: string; table: string; body: string }
    | { at: number; kind: 'drop'; name: string; table: string };

  for (const sql of chunks) {
    const statements: Statement[] = [];
    let m: RegExpExecArray | null;

    const toggle =
      /ALTER TABLE\s+(?:IF EXISTS\s+)?(?:ONLY\s+)?(?:"?public"?\.)?"?(\w+)"?\s+(ENABLE|DISABLE)\s+ROW LEVEL SECURITY/gi;
    while ((m = toggle.exec(sql))) {
      statements.push({
        at: m.index,
        kind: 'rls',
        table: m[1],
        enable: m[2].toUpperCase() === 'ENABLE',
      });
    }

    // Policy names are either bare identifiers or "quoted names with spaces";
    // both forms are live in this repo.
    const create =
      /CREATE POLICY\s+(?:IF NOT EXISTS\s+)?(?:"([^"]+)"|(\w+))\s+ON\s+(?:"?public"?\.)?"?(\w+)"?/gi;
    while ((m = create.exec(sql))) {
      statements.push({
        at: m.index,
        kind: 'create',
        name: m[1] ?? m[2],
        table: m[3],
        body: sql.slice(m.index, statementEnd(sql, m.index)),
      });
    }

    const drop =
      /DROP POLICY\s+(?:IF EXISTS\s+)?(?:"([^"]+)"|(\w+))\s+ON\s+(?:"?public"?\.)?"?(\w+)"?/gi;
    while ((m = drop.exec(sql))) {
      statements.push({
        at: m.index,
        kind: 'drop',
        name: m[1] ?? m[2],
        table: m[3],
      });
    }

    statements.sort((a, b) => a.at - b.at);

    for (const statement of statements) {
      if (statement.kind === 'rls') {
        rlsEnabled.set(statement.table, statement.enable);
        continue;
      }
      if (statement.kind === 'drop') {
        policies.get(statement.table)?.delete(statement.name);
        continue;
      }
      const using = /\bUSING\s*\(/i.exec(statement.body);
      const check = /\bWITH\s+CHECK\s*\(/i.exec(statement.body);
      const command = /\bFOR\s+(ALL|SELECT|INSERT|UPDATE|DELETE)\b/i.exec(
        statement.body,
      );
      const roles = /\bTO\s+([\w, ]+?)\s*(?:USING|WITH CHECK|$)/i.exec(
        statement.body,
      );
      if (!policies.has(statement.table)) {
        policies.set(statement.table, new Map());
      }
      policies.get(statement.table)!.set(statement.name, {
        name: statement.name,
        table: statement.table,
        command: (command
          ? command[1].toUpperCase()
          : 'ALL') as Policy['command'],
        roles: roles ? roles[1].trim() : '',
        using: using
          ? balancedGroup(statement.body, using.index + using[0].length - 1)
          : null,
        check: check
          ? balancedGroup(statement.body, check.index + check[0].length - 1)
          : null,
      });
    }
  }

  return { rlsEnabled, policies };
}

const APPLIED = parseRlsDdl(APPLIED_DDL);
const DESIRED = parseRlsDdl(DDL);

// ── the contract being asserted ─────────────────────────────────────────────

/**
 * Tenant-confidential tables: money, marks, attendance, identities and the
 * audit trail over them. Every one is declared with literal DDL, so the parser
 * can see the whole of its policy set.
 *
 * Deliberately NOT here: bank_accounts, payment_gateway_settings,
 * mpesa_settings, sms_settings, whatsapp_settings and student_medical_records.
 * Migration 20260604180000 drops and rebuilds their policies through
 * `EXECUTE format(...)`, which this parser cannot see; asserting the stale
 * static policies for them would be asserting a state that no longer exists.
 * They are covered by the dynamic-migration suite at the end of this file.
 */
const SENSITIVE_TABLES = [
  'students',
  'staff',
  'classes',
  'invoices',
  'payments',
  'grades',
  'attendance',
  'attendance_records',
  'student_guardians',
  'student_enrollments',
  'fee_structures',
  'profiles',
  'users',
  'messages',
  'message_recipients',
  'audit_logs',
  'organizations',
] as const;

/** The tenant predicate every policy on those tables is expected to carry. */
const TENANT_SCOPED = /\btenant_id\s*=\s*public\.get_user_tenant_id\(\)/i;

/** A predicate that grants everything — `USING (true)`. */
const UNCONDITIONAL = /^\s*true\s*$/i;

const READ_COMMANDS = new Set<Policy['command']>(['ALL', 'SELECT']);
const WRITE_COMMANDS = new Set<Policy['command']>([
  'ALL',
  'INSERT',
  'UPDATE',
  'DELETE',
]);

function policiesFor(state: RlsState, table: string): Policy[] {
  return [...(state.policies.get(table)?.values() ?? [])];
}

/** The clause PostgreSQL evaluates for this policy's command. */
function governingClause(policy: Policy): string {
  if (policy.command === 'INSERT') return policy.check ?? '';
  if (policy.command === 'DELETE' || policy.command === 'SELECT') {
    return policy.using ?? '';
  }
  return policy.check ?? policy.using ?? '';
}

/** Read policies whose USING clause is scoped to the caller's tenant. */
function tenantScopedReadPolicies(state: RlsState, table: string): Policy[] {
  return policiesFor(state, table).filter(
    (p) => READ_COMMANDS.has(p.command) && TENANT_SCOPED.test(p.using ?? ''),
  );
}

/** Write policies whose governing clause is NOT tenant-scoped. */
function unscopedWritePolicies(state: RlsState, table: string): Policy[] {
  return policiesFor(state, table).filter(
    (p) => WRITE_COMMANDS.has(p.command) && !TENANT_SCOPED.test(governingClause(p)),
  );
}

/**
 * The three write policies on sensitive tables that are legitimately NOT
 * tenant-scoped, each pinned to the narrower predicate it uses instead. Pinned
 * as an exact set so that ADDING a fourth fails here, and pinned with a regex so
 * that relaxing one of these three to `true` fails here too.
 */
const NARROWER_THAN_TENANT: Record<string, RegExp> = {
  // Self-row only: a user may create and edit their own profile row.
  'profiles.profiles_insert': /\bid\s*=\s*\(\s*SELECT auth\.uid\(\)\s*\)/i,
  'profiles.profiles_update': /\bid\s*=\s*\(\s*SELECT auth\.uid\(\)\s*\)/i,
  // Platform staff only — strictly narrower than tenant membership.
  'organizations.organizations_delete': /public\.is_platform_admin\(\)/i,
};

/**
 * Policies that grant browser roles (anon/authenticated) nothing at all.
 * Migration 20261118190000 (INV-AUTHZ-028) drops the tenant-scoped
 * users_tenant_iso and replaces it with `users_deny_direct`:
 * `FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)`, because the
 * portal reads through the NestJS BFF and service_role bypasses RLS. That is
 * strictly narrower than tenant membership, so the read/write assertions accept
 * it only when the pinned predicate is exactly `false`.
 */
const DENY_DIRECT: Record<string, RegExp> = {
  'users.users_deny_direct': /^\s*false\s*$/i,
};

// ── suites ──────────────────────────────────────────────────────────────────

describe('RLS DDL sources', () => {
  it('resolves at least one DDL source (a skipped policy test is a dead check)', () => {
    expect(SOURCES.length).toBeGreaterThan(0);
    expect(DDL.length).toBeGreaterThan(0);
    expect(DDL.join('').length).toBeGreaterThan(1_000_000);
  });

  it('parsed real policy DDL, not an empty match set (guards a vacuous regex)', () => {
    const enabled = [...DESIRED.rlsEnabled.values()].filter(Boolean).length;
    expect(enabled).toBeGreaterThanOrEqual(450);
    expect(DESIRED.policies.size).toBeGreaterThanOrEqual(440);
    const total = [...DESIRED.policies.values()].reduce((n, p) => n + p.size, 0);
    expect(total).toBeGreaterThanOrEqual(950);
  });

  it('keeps the applied contract separate from queued policy migrations', () => {
    expect(APPLIED_SOURCES.map((source) => source.label)).toEqual([
      'backend/prisma/migrations/0_baseline/migration.sql',
      'backend/prisma/applied-ddl.sql',
    ]);
    const appliedUnscoped = SENSITIVE_TABLES.flatMap((table) =>
      unscopedWritePolicies(APPLIED, table).map((policy) =>
        `${table}.${policy.name}`,
      ),
    ).sort();
    expect(appliedUnscoped).toEqual([
      'audit_logs.audit_logs_insert',
      ...Object.keys(NARROWER_THAN_TENANT),
    ].sort());
  });

  it('reads the clauses, not just the statement names', () => {
    const all = [...DESIRED.policies.values()].flatMap((p) => [...p.values()]);
    const commands = new Set(all.map((p) => p.command));
    for (const command of ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'ALL']) {
      expect(commands).toContain(command);
    }
    // Predicates must have been captured, not left null by a broken matcher.
    expect(all.filter((p) => p.check).length).toBeGreaterThanOrEqual(400);
    expect(all.filter((p) => p.using).length).toBeGreaterThanOrEqual(400);
    expect(
      all.filter((p) => TENANT_SCOPED.test(p.using ?? p.check ?? '')).length,
    ).toBeGreaterThanOrEqual(400);
  });

  it('leaves no table with RLS turned back off', () => {
    const disabled = [...DESIRED.rlsEnabled.entries()]
      .filter(([, on]) => !on)
      .map(([table]) => table)
      .sort();
    expect(disabled).toEqual([]);
  });
});

describe('every tenant-confidential table declares RLS', () => {
  it.each(SENSITIVE_TABLES)('%s has ROW LEVEL SECURITY enabled', (table) => {
    expect(`${table}:${DESIRED.rlsEnabled.get(table)}`).toBe(`${table}:true`);
  });

  it.each(SENSITIVE_TABLES)('%s has at least one policy', (table) => {
    // RLS enabled with zero policies denies everything, which is safe but is
    // never what these tables mean; an empty set here means the policies were
    // dropped and not replaced.
    expect(policiesFor(DESIRED, table).length).toBeGreaterThan(0);
  });

  it.each(SENSITIVE_TABLES)(
    '%s can only be READ within the caller’s tenant',
    (table) => {
      const scoped = tenantScopedReadPolicies(DESIRED, table)
        .map((p) => `${p.name}(${p.command})`)
        .join(', ');
      const denied = policiesFor(DESIRED, table)
        .filter(
          (p) =>
            READ_COMMANDS.has(p.command) &&
            DENY_DIRECT[`${table}.${p.name}`]?.test((p.using ?? '').trim()),
        )
        .map((p) => `${p.name}(${p.command})`)
        .join(', ');
      const evidence = scoped ? `tenant-scoped: ${scoped}` : `deny-direct: ${denied}`;
      expect(`${table} read access: ${evidence}`).not.toMatch(/: NONE$/);
      expect(`${table} read access: ${evidence}`).not.toMatch(/: deny-direct:\s*$/);
    },
  );

  it.each(SENSITIVE_TABLES)(
    '%s grants nothing unconditionally',
    (table) => {
      // `USING (true)` on one of these is a full cross-tenant read of the
      // table, whatever the other policies say — policies OR together.
      const blanket = policiesFor(DESIRED, table)
        .filter(
          (p) =>
            UNCONDITIONAL.test(p.using ?? '') || UNCONDITIONAL.test(p.check ?? ''),
        )
        .map((p) => `${p.name}(${p.command})`);
      expect(blanket).toEqual([]);
    },
  );

  it('tenant-qualifies every write policy except three pinned exceptions', () => {
    const unscoped = SENSITIVE_TABLES.flatMap((table) =>
      unscopedWritePolicies(DESIRED, table).map((p) => `${table}.${p.name}`),
    ).sort();
    expect(unscoped).toEqual([
      ...Object.keys(NARROWER_THAN_TENANT),
      ...Object.keys(DENY_DIRECT),
    ].sort());
  });

  it.each(Object.entries(NARROWER_THAN_TENANT))(
    '%s is narrowed by something stricter than tenant membership',
    (key, pattern) => {
      const [table, name] = key.split('.');
      const policy = DESIRED.policies.get(table)?.get(name);
      expect(policy).toBeDefined();
      const clause = governingClause(policy!);
      expect(`${key}: ${clause.replace(/\s+/g, ' ').trim()}`).toMatch(pattern);
      expect(UNCONDITIONAL.test(clause)).toBe(false);
    },
  );

  it.each(Object.entries(DENY_DIRECT))(
    '%s denies browser roles outright and keeps the pinned predicate',
    (key, pattern) => {
      const [table, name] = key.split('.');
      const policy = DESIRED.policies.get(table)?.get(name);
      expect(policy).toBeDefined();
      const clause = governingClause(policy!);
      const normalized = clause.replace(/\s+/g, ' ').trim();
      expect(`${key}:${normalized}`).toBe(`${key}:false`);
      expect(normalized).toMatch(pattern);
      expect(policy!.using?.trim()).toBe('false');
      expect(policy!.check?.trim()).toBe('false');
      expect(UNCONDITIONAL.test(clause)).toBe(false);
    },
  );
});

describe('the helpers every tenant predicate calls', () => {
  /** Last definition wins, exactly as a chronological replay would apply it. */
  const definitions = new Map<string, string>();
  for (const sql of DDL) {
    const re =
      /CREATE(?:\s+OR\s+REPLACE)?\s+FUNCTION\s+(?:"?public"?\.)?"?(\w+)"?\s*\(/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(sql))) {
      const rest = sql.slice(m.index, m.index + 4000);
      const tag = /\$(\w*)\$/.exec(rest)?.[0];
      let body = rest;
      if (tag) {
        const open = rest.indexOf(tag);
        const close = rest.indexOf(tag, open + tag.length);
        if (close > 0) {
          const semi = rest.indexOf(';', close + tag.length);
          body = rest.slice(0, semi > 0 ? semi + 1 : close + tag.length);
        }
      }
      definitions.set(m[1], body);
    }
  }

  it.each(['get_user_tenant_id', 'is_platform_admin', 'is_org_admin'])(
    'public.%s() is defined in the DDL',
    (fn) => {
      expect(definitions.get(fn)?.length ?? 0).toBeGreaterThan(50);
    },
  );

  it.each(['get_user_tenant_id', 'is_platform_admin', 'is_org_admin'])(
    'public.%s() is SECURITY DEFINER with a pinned search_path',
    (fn) => {
      const body = definitions.get(fn) ?? '';
      // SECURITY DEFINER is required: the helper reads profiles / user_roles,
      // which are themselves RLS-protected, so an INVOKER function would
      // recurse into the policy it is being called from and resolve to NULL —
      // i.e. deny everything, or worse, be "fixed" by loosening the policy.
      expect(`${fn} SECURITY DEFINER: ${/SECURITY\s+DEFINER/i.test(body)}`).toBe(
        `${fn} SECURITY DEFINER: true`,
      );
      // A mutable search_path on a SECURITY DEFINER function is a privilege
      // escalation path (and a Supabase advisor finding).
      expect(`${fn} search_path: ${/SET\s+search_path\s*=/i.test(body)}`).toBe(
        `${fn} search_path: true`,
      );
    },
  );

  it('resolves get_user_tenant_id() against a real tenant column', () => {
    const body = definitions.get('get_user_tenant_id') ?? '';
    expect(body).toMatch(/SELECT\s+tenant_id\s+FROM\s+public\.\w+/i);
    expect(body).toMatch(/auth\.uid\(\)/);
  });
});

describe('the dynamic role-gate migration (20260604180000)', () => {
  /**
   * These six tables have their policies dropped and rebuilt through
   * `EXECUTE format(...)`, so the replay above cannot see the result. The
   * migration TEXT is still real input, and the templates it executes are
   * still assertable: each must keep the tenant predicate alongside the role
   * gate, or the role gate would have replaced tenant isolation rather than
   * added to it.
   */
  const file = path.join(
    REPO_ROOT,
    'supabase',
    'migrations',
    '20260604180000_rls_role_gate_sensitive_tables.sql',
  );
  const sql = existsSync(file) ? readFileSync(file, 'utf8') : '';

  it('is present (its tables are excluded from the static list above)', () => {
    expect(sql.length).toBeGreaterThan(1000);
  });

  it.each([
    'bank_accounts',
    'payment_gateway_settings',
    'mpesa_settings',
    'sms_settings',
    'whatsapp_settings',
    'student_medical_records',
  ])('names %s as a role-gated table', (table) => {
    expect(sql).toContain(table);
  });

  it('keeps the tenant predicate in every policy template it executes', () => {
    const templates = [...sql.matchAll(/CREATE POLICY[\s\S]*?;/gi)].map((m) =>
      m[0].replace(/\s+/g, ' '),
    );
    expect(templates.length).toBeGreaterThanOrEqual(8);
    for (const template of templates) {
      expect(template).toMatch(TENANT_SCOPED);
      expect(template).toMatch(/public\.user_has_role\(/);
    }
  });

  it('defines user_has_role() tenant-scoped, SECURITY DEFINER, search_path pinned', () => {
    const fn = /CREATE OR REPLACE FUNCTION public\.user_has_role[\s\S]*?\$\$;/i.exec(
      sql,
    )?.[0];
    expect(fn).toBeDefined();
    expect(fn!).toMatch(/SECURITY\s+DEFINER/i);
    expect(fn!).toMatch(/SET\s+search_path\s*=/i);
    // Without this the helper would answer "yes" for a role held in ANOTHER
    // tenant, turning the role gate into a cross-tenant hole.
    expect(fn!).toMatch(/ur\.tenant_id\s*=\s*public\.get_user_tenant_id\(\)/i);
  });
});

/**
 * MUTATION PROOF, kept in the suite.
 *
 * Each case re-derives from a COPY of the real DDL with one thing broken, and
 * asserts the checks above go red. A policy test nobody has ever seen fail is a
 * policy test nobody knows works.
 */
describe('the checks above fail when the DDL regresses', () => {
  it('reports NO tenant-scoped read policy when students_select is deleted', () => {
    const mutated = parseRlsDdl(
      DDL.map((sql) =>
        sql.replace(/CREATE POLICY\s+students_select[\s\S]*?;/gi, ''),
      ),
    );
    expect(tenantScopedReadPolicies(mutated, 'students')).toEqual([]);
    // …while the untouched tables are unaffected, so the mutation is targeted.
    expect(
      tenantScopedReadPolicies(mutated, 'invoices').length,
    ).toBeGreaterThan(0);
  });

  it('reports RLS off when a later migration disables it', () => {
    const mutated = parseRlsDdl([
      ...DDL,
      'ALTER TABLE public.students DISABLE ROW LEVEL SECURITY;',
    ]);
    expect(mutated.rlsEnabled.get('students')).toBe(false);
    expect(mutated.rlsEnabled.get('invoices')).toBe(true);
  });

  it('flags an unconditional policy added to a sensitive table', () => {
    const mutated = parseRlsDdl([
      ...DDL,
      'CREATE POLICY students_open ON public.students FOR SELECT USING (true);',
    ]);
    const blanket = policiesFor(mutated, 'students')
      .filter((p) => UNCONDITIONAL.test(p.using ?? ''))
      .map((p) => p.name);
    expect(blanket).toEqual(['students_open']);
  });

  it('flags a write policy that drops the tenant predicate', () => {
    const mutated = parseRlsDdl([
      ...DDL,
      'DROP POLICY IF EXISTS students_update ON public.students;\n' +
        'CREATE POLICY students_update ON public.students FOR UPDATE ' +
        'USING (true) WITH CHECK (public.is_org_admin());',
    ]);
    expect(unscopedWritePolicies(mutated, 'students').map((p) => p.name)).toEqual(
      ['students_update'],
    );
  });

  it('keeps a policy that is dropped and immediately re-created in one file', () => {
    // The repo's own idiom. A two-pass parser (all CREATEs, then all DROPs)
    // would delete the re-added policy and report the table unprotected.
    const state = parseRlsDdl([
      'ALTER TABLE public.widgets ENABLE ROW LEVEL SECURITY;\n' +
        'DROP POLICY IF EXISTS widgets_select ON public.widgets;\n' +
        'CREATE POLICY widgets_select ON public.widgets FOR SELECT ' +
        'USING (tenant_id = public.get_user_tenant_id());',
    ]);
    expect(tenantScopedReadPolicies(state, 'widgets').map((p) => p.name)).toEqual(
      ['widgets_select'],
    );
  });

  it('drops a policy that is removed after being created', () => {
    const state = parseRlsDdl([
      'CREATE POLICY widgets_select ON public.widgets FOR SELECT ' +
        'USING (tenant_id = public.get_user_tenant_id());\n' +
        'DROP POLICY widgets_select ON public.widgets;',
    ]);
    expect(policiesFor(state, 'widgets')).toEqual([]);
  });

  it('reads a quoted policy name and a nested predicate without truncating', () => {
    const state = parseRlsDdl([
      'CREATE POLICY "Users can view own tenant subscription" ON "public"."subs" ' +
        "FOR SELECT TO authenticated USING (tenant_id = public.get_user_tenant_id() " +
        "AND status IN ('active', 'trialing'));",
    ]);
    const policy = state.policies.get('subs')!.get(
      'Users can view own tenant subscription',
    )!;
    expect(policy.command).toBe('SELECT');
    expect(policy.roles).toBe('authenticated');
    expect(policy.using).toContain("status IN ('active', 'trialing')");
  });
});
