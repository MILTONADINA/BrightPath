// INV-VERIFY-024-CLASS: Walks every portal production source and asserts none makes a direct supabase.auth credential or session call.
/**
 * BPA-AUTH-CEREMONIES — FR-002 (BP-IDENTITY-PASSWORD-001), FR-011, ADR-005,
 * CLAUDE.md rule 3: the portal never runs a provider credential ceremony from
 * the browser. Sign-in, sign-up, password set, recovery, OTP, MFA and session
 * reads go through NestJS (`@/lib/api/auth/web-session`) only.
 *
 * Static sweep of every portal source file (tests and the generated
 * `integrations/supabase` client excluded). Comments are stripped first, so a
 * comment that names a removed call is not a finding, but any executable
 * occurrence is.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(process.cwd(), 'src');

const FORBIDDEN =
  /supabase\s*\.\s*auth\s*\.\s*(signIn|signUp|updateUser|resetPasswordForEmail|verifyOtp|mfa|getSession)/;

const SOURCE_FILE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const TEST_FILE = /\.(test|spec)\.(ts|tsx|js|jsx)$/;

function excluded(rel: string): boolean {
  const parts = rel.split(sep);
  if (parts.includes('tests') || parts.includes('__tests__')) return true;
  if (rel.startsWith(join('integrations', 'supabase'))) return true;
  return TEST_FILE.test(rel);
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full, out);
    } else if (SOURCE_FILE.test(name)) {
      const rel = relative(SRC, full);
      if (!excluded(rel)) out.push(full);
    }
  }
  return out;
}

/** Removes block and line comments; keeps `://` inside URLs intact. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

describe('FR-002 no direct provider auth in the portal', () => {
  it('the sweep pattern catches every forbidden call shape', () => {
    for (const call of [
      'supabase.auth.signInWithPassword({})',
      'supabase.auth.signUp({})',
      'supabase.auth.updateUser({})',
      'supabase.auth.resetPasswordForEmail(e)',
      'supabase.auth.verifyOtp({})',
      'supabase.auth.mfa.enroll({})',
      'supabase.auth.getSession()',
      'supabase\n  .auth\n  .getSession()',
    ]) {
      expect(FORBIDDEN.test(stripComments(call))).toBe(true);
    }
    expect(FORBIDDEN.test(stripComments('// supabase.auth.signUp() was removed'))).toBe(false);
  });

  it('scans a non-trivial portal source tree', () => {
    expect(walk(SRC).length).toBeGreaterThan(50);
  });

  it('has zero executable supabase.auth credential/session calls', () => {
    const findings: string[] = [];
    for (const file of walk(SRC)) {
      const code = stripComments(readFileSync(file, 'utf8'));
      code.split('\n').forEach((line, index) => {
        if (FORBIDDEN.test(line)) findings.push(`${relative(SRC, file)}:${index + 1}`);
      });
      // Multi-line chains (`supabase\n.auth\n.signUp`) are caught on the whole file.
      if (FORBIDDEN.test(code) && !findings.some((f) => f.startsWith(relative(SRC, file)))) {
        findings.push(relative(SRC, file));
      }
    }
    expect(findings).toEqual([]);
  });

  it('the invitation and sign-up pages import no provider client', () => {
    for (const page of [
      join(SRC, 'pages', 'acceptInvitationHelpers.ts'),
      join(SRC, 'pages', 'AcceptInvitation.tsx'),
      join(SRC, 'pages', 'NewSignupFlow.tsx'),
    ]) {
      expect(readFileSync(page, 'utf8')).not.toMatch(/supabase-client|integrations\/supabase/);
    }
  });
});
