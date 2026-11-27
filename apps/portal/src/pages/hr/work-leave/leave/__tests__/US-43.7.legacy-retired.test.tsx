// INV-VERIFY-024-TOPOLOGY: Verifies the portal route table maps the legacy leave paths to FeatureNotAvailablePage and staff leave to MyLeavePage.
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { describe, expect, it } from 'vitest';

/**
 * Feature 43 (FR-011 / FR-012 / US-43.7): the legacy leave screens are
 * retired. Staff self-service uses the policy-versioned page; legacy HR paths
 * stay contained until admitted. No portal source
 * calls a removed route (approve, reject, deny, requests/staff/:id,
 * versioned-requests, ledger-balance) or renders supporting_document_url.
 */
const SRC = resolve(__dirname, '../../../../..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === 'tests' || name === '__tests__' || name === 'integrations' ? [] : sources(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith('database.types.ts') ? [p] : [];
  });
}

describe('US-43.7 legacy leave surfaces retired', () => {
  it('/staff/leave renders MyLeavePage and legacy /hr leave paths remain unavailable', () => {
    const shared = readFileSync(join(SRC, 'routes/shared.routes.imports.ts'), 'utf8');
    expect(shared).toMatch(/StaffLeaveManagement = lazyWithRetry\(\(\) => import\("@\/pages\/hr\/work-leave\/leave\/MyLeavePage"\)/);
    const admin = readFileSync(join(SRC, 'routes/admin.routes.tsx'), 'utf8');
    for (const path of ['/hr/leave', '/hr/leave-management', '/hr/leave-requests', '/hr/leave-balance']) {
      expect(admin).toContain(`rbacRoute("${path}", FeatureNotAvailablePage)`);
    }
    expect(admin).toContain('import("@/pages/employment/FeatureNotAvailablePage")');
    expect(admin).not.toContain('LegacyLeaveQueue');
  });

  it('no portal source calls a removed leave route or shows supporting_document_url', () => {
    const offenders = sources(SRC).filter((p) => {
      const code = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      return /staff\/leave\/(requests\/[^'"`]*\/(approve|reject|deny)\b|requests\/staff\/|versioned-requests|ledger-balance)|supporting_document_url/.test(code);
    });
    expect(offenders).toEqual([]);
  });
});
