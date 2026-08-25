#!/usr/bin/env node
/**
 * Gate [16]'s eye: no cleartext credentials, no direct writes to auth.users,
 * and no top-level authorization grants anywhere under supabase/migrations.
 *
 * WHY THIS IS NOT A grep
 * ----------------------
 * The original gate was three chained greps, and all three were blind:
 *
 *   1. `grep -rlniE "INSERT[[:space:]]+INTO[[:space:]]+auth\.users"` is
 *      line-based, so the identical statement written as
 *          INSERT INTO
 *            auth.users (id, email, encrypted_password, ...)
 *      never matched. Only source formatting separated a caught seed from an
 *      uncaught one.
 *   2. The credential scan piped through `grep -viE "...|gen_random_uuid|..."`,
 *      which discards the WHOLE line when it mentions gen_random_uuid — and
 *      every seed VALUES row does, because the id is generated. The
 *      `crypt('literal')` on that same line was thrown away with it.
 *   3. `grep -v "^\s*--"` could never match anything: `grep -rn` prints
 *      `file:line:content`, so `^` sees the filename, not the SQL.
 *
 * So this scanner parses instead of pattern-matching lines: SQL comments and
 * string bodies are located properly, statements are matched across newlines,
 * and the "generated password" exemption is targeted at the password value
 * rather than at every line that happens to mention a UUID.
 *
 * The incident this exists for: 20260208001000_seed_all_test_users.sql shipped
 * 56 auth.users rows sharing ONE cleartext password to PRODUCTION.
 *
 * Usage:
 *   node scripts/migration-credential-scan.mjs [dir]   # scan (selftest first)
 *   node scripts/migration-credential-scan.mjs --selftest
 */
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

/**
 * Blank out SQL comments while preserving every byte offset and newline, so a
 * match's line number still refers to the real file. String bodies and
 * dollar-quoted blocks are skipped so a `--` inside a literal is not mistaken
 * for a comment.
 */
export function maskComments(src) {
  const out = src.split('');
  const n = src.length;
  let i = 0;
  while (i < n) {
    const c = src[i];
    if (c === "'" || c === '"') {
      const quote = c;
      i += 1;
      while (i < n) {
        if (src[i] === quote && src[i + 1] === quote) {
          i += 2;
          continue;
        }
        if (src[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (c === '$') {
      const tag = /^\$[A-Za-z_0-9]*\$/.exec(src.slice(i, i + 64));
      if (tag) {
        const end = src.indexOf(tag[0], i + tag[0].length);
        i = end === -1 ? n : end + tag[0].length;
        continue;
      }
      i += 1;
      continue;
    }
    if (c === '-' && src[i + 1] === '-') {
      while (i < n && src[i] !== '\n') {
        out[i] = ' ';
        i += 1;
      }
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end === -1 ? n : end + 2;
      for (let k = i; k < stop; k += 1) if (out[k] !== '\n') out[k] = ' ';
      i = stop;
      continue;
    }
    i += 1;
  }
  return out.join('');
}

/**
 * Blank dollar-quoted bodies without changing offsets. Migration files define
 * legitimate runtime functions that insert user_roles only after application
 * validation; INV-SEC-001 forbids replay-time grants, not those function
 * definitions. Keeping this mask separate lets the auth.users and credential
 * rules retain their intentionally stricter whole-file scope.
 */
export function maskDollarQuotedBodies(src) {
  const out = src.split('');
  const n = src.length;
  let i = 0;
  while (i < n) {
    const c = src[i];
    if (c === "'" || c === '"') {
      const quote = c;
      i += 1;
      while (i < n) {
        if (src[i] === quote && src[i + 1] === quote) {
          i += 2;
          continue;
        }
        if (src[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (c !== '$') {
      i += 1;
      continue;
    }
    const tag = /^\$[A-Za-z_0-9]*\$/.exec(src.slice(i, i + 64));
    if (!tag) {
      i += 1;
      continue;
    }
    const bodyEnd = src.indexOf(tag[0], i + tag[0].length);
    const stop = bodyEnd === -1 ? n : bodyEnd + tag[0].length;
    for (let k = i; k < stop; k += 1) if (out[k] !== '\n') out[k] = ' ';
    i = stop;
  }
  return out.join('');
}

/**
 * A migration may knowingly contain something that looks like a credential
 * (a fixture hash, a documented example). It says so in a comment on the
 * offending line or in the three lines above it: `-- justified: ...`.
 */
const JUSTIFIED = /justified:/i;
const JUSTIFY_LOOKBACK = 3;

const RULES = [
  {
    id: 'auth-write',
    label: 'migration writes auth.users directly — this creates real logins in prod',
    // Matched on whitespace-flattened text, so line wrapping cannot hide it.
    re: /\b(insert\s+into|update|delete\s+from|merge\s+into|copy)\s+"?auth"?\s*\.\s*"?users"?/gi,
  },
  {
    id: 'authorization-seed',
    label: 'migration writes user_roles directly — replay must not grant production authority',
    // Runtime function definitions are dollar-quoted and masked for this rule
    // only. Direct replay-time grants, including wrapped and quoted spellings,
    // remain visible. DELETE is deliberately permitted for exact revocation.
    scope: 'top-level',
    re: /\b(?:insert\s+into|update|merge\s+into|copy)\s+(?:"?public"?\s*\.\s*)?"?user_roles"?\b/gi,
  },
  {
    id: 'crypt-literal',
    label: 'crypt() called on a cleartext password literal',
    re: /\bcrypt\s*\(\s*'[^']+'/gi,
  },
  {
    id: 'password-literal',
    label: 'password column assigned a string literal',
    re: /\b(?:encrypted_)?password\s*(?::=|=)\s*'[^']+'/gi,
  },
  {
    id: 'encrypted-password-value',
    label: 'encrypted_password written with a literal value in the same statement',
    re: /\bencrypted_password\b[^;]{0,400}?'[^']{6,}'/gi,
  },
  {
    id: 'secret-literal',
    label: 'secret/key/token assigned a string literal',
    re: /\b(?:service_role_key|jwt_secret|api_key|apikey|access_token|client_secret|webhook_secret)\s*(?::=|=)\s*'[^']{8,}'/gi,
  },
  {
    id: 'credential-column-values',
    label: 'INSERT names a credential column and carries a string literal',
    // The rules above only match ASSIGNMENT syntax (`password = '...'`), which
    // is how an UPDATE is written — but a migration SEEDS with
    // `INSERT INTO t (cols) VALUES (...)`, and that shape slipped straight
    // through. Match on the COLUMN LIST naming a credential, then require a
    // quoted literal of real length somewhere in the same statement.
    // `(?<!:)` keeps a psql variable (`:'admin_password'`) out of it — that is
    // a placeholder the operator supplies at apply time, not a shipped secret.
    re: /\binsert\s+into\s+[^(;]{1,120}\(([^)]*\b(?:encrypted_password|password|passwd|secret|api_?key|access_token|refresh_token|client_secret|webhook_secret|service_role_key|jwt_secret|private_key)\b[^)]*)\)\s*(?:values|select)[^;]{0,800}?(?<!:)'[^']{6,}'/gi,
  },
  {
    id: 'provider-secret-shape',
    label: 'live provider key or JWT literal, wherever it sits',
    // Column-name-independent: a real Stripe/SendGrid/Google/Slack key or a
    // JWT pasted into ANY position is a credential no matter what the column
    // is called. This is the backstop for a seed whose column list says
    // nothing incriminating (`INSERT INTO app_settings (key, value)`).
    // The JWT arm needs no long tail: `eyJ` plus a base64 header of real length
    // is already unambiguous (it is `{"alg"…` encoded), and a truncated or
    // example token is just as much a leak as a complete one.
    re: /(?:sk_live_|rk_live_|pk_live_|whsec_|SG\.|AIza|xox[baprs]-|ghp_|glpat-)[A-Za-z0-9_-]{8,}|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{3,}\.[A-Za-z0-9_-]{3,}/g,
  },
];

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text[i] === '\n') line += 1;
  return line;
}

function isJustified(rawLines, line) {
  const from = Math.max(0, line - 1 - JUSTIFY_LOOKBACK);
  return rawLines.slice(from, line).some((l) => JUSTIFIED.test(l));
}

/** Scan one SQL source. Returns [{rule, label, line, excerpt}]. */
export function scanSql(source) {
  const masked = maskComments(source);
  const topLevel = maskDollarQuotedBodies(masked);
  // Both strings retain the source length, so offsets and line numbers hold.
  const flats = {
    all: masked.replace(/[\n\r\t]/g, ' '),
    'top-level': topLevel.replace(/[\n\r\t]/g, ' '),
  };
  const rawLines = source.split('\n');
  const findings = [];
  for (const rule of RULES) {
    const flat = flats[rule.scope ?? 'all'];
    rule.re.lastIndex = 0;
    let m;
    while ((m = rule.re.exec(flat)) !== null) {
      const line = lineOf(masked, m.index);
      if (isJustified(rawLines, line)) continue;
      findings.push({
        rule: rule.id,
        label: rule.label,
        line,
        excerpt: m[0].replace(/\s+/g, ' ').slice(0, 120),
      });
    }
  }
  return findings;
}

function sqlFilesIn(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) files.push(...sqlFilesIn(p));
    else if (e.name.endsWith('.sql')) files.push(p);
  }
  return files;
}

/* ------------------------------------------------------------------ */
/* Selftest — a gate that cannot prove it still sees must not certify. */
/* ------------------------------------------------------------------ */

const MUST_CATCH = [
  {
    name: 'auth.users seed wrapped across lines (the exact shape grep missed)',
    sql: [
      'INSERT INTO',
      '  auth.users (id, email, encrypted_password, email_confirmed_at)',
      "VALUES (gen_random_uuid(), 'ops@brightpath.app', crypt('OpsPass!2026', gen_salt('bf')), now());",
    ].join('\n'),
    rules: ['auth-write', 'crypt-literal'],
  },
  {
    name: 'auth.users seed on one line',
    sql: "INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), 'a@b.c');",
    rules: ['auth-write'],
  },
  {
    name: 'quoted schema and padded dot',
    sql: 'INSERT INTO "auth" . "users" (id) VALUES (gen_random_uuid());',
    rules: ['auth-write'],
  },
  {
    name: 'crypt literal on a VALUES row that also generates a uuid',
    sql: "SELECT gen_random_uuid(), crypt('Passw0rd!', gen_salt('bf'));",
    rules: ['crypt-literal'],
  },
  {
    name: 'password assignment',
    sql: "UPDATE staff SET password = 'hunter2' WHERE id = 1;",
    rules: ['password-literal'],
  },
  {
    name: 'service_role key assigned a literal',
    sql: "UPDATE settings SET service_role_key = 'eyJhbGciOiJIUzI1NiJ9abcdef';",
    rules: ['secret-literal'],
  },
  {
    // The three below are written the way a migration ACTUALLY seeds a value.
    // The original fixtures were fitted to the regexes instead of to real SQL,
    // which is why the assignment-only blind spot survived its own selftest.
    name: 'password seeded through an INSERT column list',
    sql: "INSERT INTO public.profiles (id, password) VALUES (gen_random_uuid(), 'Hunter2!');",
    rules: ['credential-column-values'],
  },
  {
    name: 'gateway keys seeded through an INSERT column list',
    sql: "INSERT INTO payment_gateway_settings (provider, api_key, client_secret) VALUES ('stripe', 'sk_live_51Habcdefghijklmnop', 'whsec_abcdef123456');",
    rules: ['credential-column-values', 'provider-secret-shape'],
  },
  {
    name: 'a JWT hidden behind an innocent column list',
    sql: "INSERT INTO app_settings (key, value) VALUES ('service_role_key', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.super.secretpayload');",
    rules: ['provider-secret-shape'],
  },
  {
    name: 'credential column seeded across wrapped lines',
    sql: [
      'INSERT INTO integrations',
      '  (provider, webhook_secret)',
      "VALUES ('mpesa', 'a-very-real-shared-secret');",
    ].join('\n'),
    rules: ['credential-column-values'],
  },
  {
    name: 'UPDATE auth.users',
    sql: "UPDATE auth.users SET email_confirmed_at = now();",
    rules: ['auth-write'],
  },
  {
    name: 'production role grant wrapped across lines',
    sql: [
      'INSERT INTO',
      '  public.user_roles (user_id, role)',
      "SELECT gen_random_uuid(), 'platform_admin';",
    ].join('\n'),
    rules: ['authorization-seed'],
  },
  {
    name: 'quoted bulk role promotion',
    sql: 'UPDATE "public" . "user_roles" SET role = \'admin\' WHERE role IS NULL;',
    rules: ['authorization-seed'],
  },
];

const MUST_IGNORE = [
  {
    name: 'FK reference to auth.users',
    sql: 'CREATE TABLE t (user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE);',
  },
  {
    name: 'SELECT from auth.users inside a trigger',
    sql: 'SELECT 1 FROM auth.users WHERE id = NEW.user_id;',
  },
  {
    name: 'commented-out seed',
    sql: [
      "-- INSERT INTO auth.users (id, email, encrypted_password)",
      "-- VALUES (gen_random_uuid(), 'a@b.c', crypt('nope', gen_salt('bf')));",
    ].join('\n'),
  },
  {
    name: 'block-commented seed',
    sql: "/* INSERT INTO auth.users (id) VALUES (gen_random_uuid()); */ SELECT 1;",
  },
  {
    name: 'generated password, not a literal',
    sql: "UPDATE staff SET password = gen_random_uuid()::text;",
  },
  {
    name: 'psql variable, not a literal',
    sql: "UPDATE staff SET password = crypt(:'admin_password', gen_salt('bf'));",
  },
  {
    name: 'justified annotation on the preceding line',
    sql: [
      '-- justified: fixture hash for the RLS regression test, not a live login',
      "UPDATE staff SET password = 'fixture-only';",
    ].join('\n'),
  },
  {
    name: 'a literal containing a double dash is not a comment',
    sql: "INSERT INTO notes (body) VALUES ('a -- not a comment');",
  },
  {
    name: 'a config row whose VALUE merely mentions a credential name',
    sql: "INSERT INTO settings (k, v) VALUES ('api_key_rotation_days', '30');",
  },
  {
    name: 'a credential column INSERTed from a variable, not a literal',
    sql: "INSERT INTO profiles (id, password) VALUES (gen_random_uuid(), :'admin_password');",
  },
  {
    name: 'a credential column set to NULL',
    sql: 'INSERT INTO profiles (id, password) VALUES (gen_random_uuid(), NULL);',
  },
  {
    name: 'runtime function body may create a validated role',
    sql: [
      'CREATE FUNCTION assign_validated_role() RETURNS void AS $fn$',
      'BEGIN',
      "  INSERT INTO public.user_roles (user_id, role) VALUES (auth.uid(), 'teacher');",
      'END;',
      '$fn$ LANGUAGE plpgsql;',
    ].join('\n'),
  },
  {
    name: 'exact historical role revocation is permitted',
    sql: "DELETE FROM public.user_roles WHERE user_id = '00000000-0000-0000-0000-000000000000';",
  },
];

export function selftest() {
  const failures = [];
  for (const c of MUST_CATCH) {
    const got = scanSql(c.sql).map((f) => f.rule);
    for (const want of c.rules) {
      if (!got.includes(want)) {
        failures.push(`MISSED [${want}] ${c.name} (got: ${got.join(',') || 'nothing'})`);
      }
    }
  }
  for (const c of MUST_IGNORE) {
    const got = scanSql(c.sql);
    if (got.length > 0) {
      failures.push(`FALSE POSITIVE [${got.map((f) => f.rule).join(',')}] ${c.name}`);
    }
  }
  // The masker must survive a real file too, not just fixtures.
  const probe = maskComments("SELECT '--x', $$ -- y $$, 1; -- z\n");
  if (probe.includes('z')) failures.push('maskComments left a trailing line comment intact');
  if (!probe.includes('--x')) failures.push('maskComments blanked a string literal');
  return failures;
}

function main() {
  const args = process.argv.slice(2);
  const failures = selftest();
  if (failures.length > 0) {
    console.error('FAIL: migration credential scanner selftest failed —');
    failures.forEach((f) => console.error(`  ${f}`));
    console.error('  The scanner cannot certify a tree it can no longer see.');
    process.exit(1);
  }
  if (args.includes('--selftest')) {
    console.log(
      `PASS: scanner selftest — ${MUST_CATCH.length} evasions caught, ` +
        `${MUST_IGNORE.length} benign shapes ignored`,
    );
    return;
  }

  const dir = args.find((a) => !a.startsWith('--')) ?? 'supabase/migrations';
  const files = sqlFilesIn(dir);
  const MIN_FILES = 100;
  if (files.length < MIN_FILES) {
    console.error(
      `FAIL: scanned only ${files.length} .sql files under ${dir} (floor ${MIN_FILES}) — ` +
        'a moved or renamed directory must not read as "no credentials".',
    );
    process.exit(1);
  }

  const hits = [];
  for (const file of files) {
    for (const f of scanSql(readFileSync(file, 'utf8'))) {
      hits.push(`${file}:${f.line}: ${f.label}\n      ${f.excerpt}`);
    }
  }
  if (hits.length > 0) {
    console.error('FAIL: credential or authentication/authorization seed in a migration — migrations RUN IN PRODUCTION:');
    hits.slice(0, 20).forEach((h) => console.error(`  ${h}`));
    if (hits.length > 20) console.error(`  … and ${hits.length - 20} more`);
    console.error('  Move seeds to scripts/dev-seed/ and pass secrets as psql variables,');
    console.error('  or annotate the line with `-- justified: <reason>` if it is genuinely inert.');
    process.exit(1);
  }
  console.log(
    `PASS: ${files.length} migrations scanned, no credential literals, auth.users writes, ` +
      'or top-level user_roles grants',
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
