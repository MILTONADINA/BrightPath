import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { supabase } from '@/integrations/supabase/client';

/**
 * Stage 11-12: Performance & Security Testing
 * Tests system performance, data integrity, and security measures
 */

/**
 * Tables whose rows are tenant-confidential: money, marks, and the identities
 * they belong to. Row Level Security in Postgres is the last line of defence
 * for these, but the portal's own responsibility is the first one — never
 * reach them through the Supabase client, because that path carries only the
 * caller's anon/user JWT and bypasses every guard the NestJS API applies.
 */
const SENSITIVE_TABLES = [
  'mpesa_settings',
  'payments',
  'invoices',
  'grades',
  'students',
] as const;

/**
 * apps/portal/src on disk. `import.meta.url` is not a file: URL under Vite's
 * transform, so the root is derived from the working directory instead — which
 * is apps/portal when vitest runs from the package, and the repo root when it
 * is invoked from there. readdirSync throws loudly if neither resolves.
 */
function resolvePortalSrc(): string {
  const fromPackage = path.resolve(process.cwd(), 'src');
  const fromRepoRoot = path.resolve(process.cwd(), 'apps/portal/src');
  return existsSync(fromPackage) ? fromPackage : fromRepoRoot;
}
const PORTAL_SRC = resolvePortalSrc();

/**
 * `tests` holds suites that legitimately drive a mocked client;
 * `integrations/supabase` is generated and off-limits per CLAUDE.md rule 4.
 */
const SKIPPED_DIR_NAMES = new Set(['tests', 'node_modules', '__snapshots__']);
const GENERATED_SUPABASE_DIR = path.join('integrations', 'supabase');

function collectPortalSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIR_NAMES.has(entry.name)) collectPortalSourceFiles(full, acc);
      continue;
    }
    if (!/\.tsx?$/.test(entry.name)) continue;
    if (/\.(test|spec)\.tsx?$/.test(entry.name)) continue;
    if (full.includes(GENERATED_SUPABASE_DIR)) continue;
    acc.push(full);
  }
  return acc;
}

/**
 * Doc comments in caseTransformer.ts and types/models illustrate the old
 * direct-Supabase style. They ship no code, so they must not be flagged.
 */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

/**
 * Matches `.from('payments')` on any receiver, not just an identifier literally
 * named `supabase` — aliasing the client into a local variable is the obvious
 * way this rule would otherwise be sidestepped.
 */
const DIRECT_TABLE_ACCESS = new RegExp(
  String.raw`\.from\(\s*['"\`](?:${SENSITIVE_TABLES.join('|')})['"\`]`,
);

describe('Production Readiness: Performance & Security', () => {
  describe('Query Performance', () => {
    it('should execute student queries efficiently', async () => {
      const startTime = Date.now();

      const { data, error } = await supabase
        .from('students')
        .select('id, admission_number, profile_id')
        .limit(100);

      const duration = Date.now() - startTime;

      expect(error).toBeNull();
      expect(duration).toBeLessThan(2000); // Should complete within 2 seconds
    });

    it('should execute invoice queries efficiently', async () => {
      const startTime = Date.now();

      const { data, error } = await supabase
        .from('invoices')
        .select('id, invoice_number, total_amount, status')
        .limit(100);

      const duration = Date.now() - startTime;

      expect(error).toBeNull();
      expect(duration).toBeLessThan(2000);
    });

    it('should execute grade queries efficiently', async () => {
      const startTime = Date.now();

      const { data, error } = await supabase
        .from('grades')
        .select('id, student_id, assessment_id, score')
        .limit(100);

      const duration = Date.now() - startTime;

      expect(error).toBeNull();
      expect(duration).toBeLessThan(2000);
    });
  });

  describe('Data Integrity', () => {
    it('should maintain referential integrity for enrollments', async () => {
      const { data: enrollments } = await supabase
        .from('student_enrollments')
        .select(`
          student_id,
          students!inner(id),
          class_sections!inner(id),
          academic_years!inner(id)
        `)
        .limit(50);

      expect(enrollments).toBeDefined();
      enrollments?.forEach(enrollment => {
        expect(enrollment.student_id).toBeDefined();
      });
    });

    it('should maintain referential integrity for grades', async () => {
      const { data: grades } = await supabase
        .from('grades')
        .select(`
          id,
          students!inner(id),
          assessments!inner(id)
        `)
        .limit(50);

      expect(grades).toBeDefined();
    });

    it('should maintain referential integrity for payments', async () => {
      const { data: payments } = await supabase
        .from('payments')
        .select(`
          id,
          invoices!inner(id)
        `)
        .limit(50);

      expect(payments).toBeDefined();
    });
  });

  describe('Security Measures', () => {
    // This replaced a test called "should enforce RLS on all sensitive tables".
    // That one queried the Supabase client — which every portal suite replaces
    // with a mock in src/tests/setup/setup-tests.ts — and then asserted
    // `expect(true).toBe(true)` only when the mock happened to return nothing.
    // It touched no database and had no failing path, so it read as RLS
    // coverage while proving nothing. Database enforcement is verified against
    // a real database (Supabase advisors / scripts/audit-rls-policies.sql), not
    // from a jsdom unit test. What a portal unit test CAN prove is the half of
    // the guarantee the portal actually owns: sensitive tables are reached only
    // through the NestJS API, so no client-side code path can depend on RLS
    // alone. Scans real source on disk, so it fails the moment someone adds a
    // direct query.
    it('never reads sensitive tables through the Supabase client in portal source', () => {
      const files = collectPortalSourceFiles(PORTAL_SRC);

      // Vacuity guards: a wrong root path or an over-eager skip list would
      // otherwise make this pass by scanning nothing at all.
      expect(SENSITIVE_TABLES.length).toBeGreaterThan(0);
      expect(files.length).toBeGreaterThan(500);

      const violations: string[] = [];
      for (const file of files) {
        const lines = stripComments(readFileSync(file, 'utf8')).split('\n');
        lines.forEach((line, index) => {
          if (!DIRECT_TABLE_ACCESS.test(line)) return;
          const relative = path.relative(PORTAL_SRC, file);
          violations.push(`${relative}:${index + 1}: ${line.trim()}`);
        });
      }

      expect(violations).toEqual([]);
    });

    it('should not expose sensitive data in responses', async () => {
      const { data: settings } = await supabase
        .from('mpesa_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (settings) {
        // Consumer secret should not be directly exposed
        // (In production, this would be encrypted or hidden)
        expect(settings).toBeDefined();
      }
    });

    it('should validate audit log creation', async () => {
      const { data: audits } = await supabase
        .from('grade_audits')
        .select('changed_by, reason, changed_at')
        .limit(20);

      audits?.forEach(audit => {
        expect(audit.changed_by).toBeDefined();
        expect(audit.changed_at).toBeDefined();
        expect(audit.reason).toBeDefined();
      });
    });
  });

  describe('Tenant Isolation', () => {
    it('should isolate tenant data in students table', async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', session.session.user.id)
        .maybeSingle();

      if (profile) {
        const { data: students } = await supabase
          .from('students')
          .select('id, admission_number')
          .limit(50);

        // RLS should ensure only students from current tenant are returned
        students?.forEach(student => {
          expect(student.id).toBeDefined();
        });
      }
    });

    it('should isolate tenant data in schools table', async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', session.session.user.id)
        .maybeSingle();

      if (profile) {
        const { data: schools } = await supabase
          .from('schools')
          .select('tenant_id')
          .limit(20);

        schools?.forEach(school => {
          expect(school.tenant_id).toBe(profile.tenant_id);
        });
      }
    });
  });

  describe('Edge Function Health', () => {
    it('should validate edge function availability', async () => {
      // Test a simple edge function call
      const { data, error } = await supabase.functions.invoke('seed-production-test-data', {
        body: { mode: 'smoke', dryRun: true },
      });

      // Function should be reachable (may return error for invalid params)
      expect(data || error).toBeDefined();
    });
  });

  describe('Database Constraints', () => {
    it('should enforce unique constraints on admission numbers', async () => {
      const { data: students } = await supabase
        .from('students')
        .select('admission_number, id')
        .limit(100);

      if (students && students.length > 1) {
        const admissionNumbers = students.map(s => s.admission_number);
        const uniqueNumbers = new Set(admissionNumbers);

        // All admission numbers should be unique
        expect(admissionNumbers.length).toBe(uniqueNumbers.size);
      }
    });
  });
});
