import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  DATA_CLASS_ENCRYPTION_POLICIES,
  policyFor,
  policyProblems,
} from './data-class-encryption-policy';

// call_sites are repository-relative ('backend/...'); resolve them from this
// package root so the canonical backend-only mount reads the same files.
const BACKEND_ROOT = path.resolve(__dirname, '../..');

describe('DataClassEncryptionPolicy registry (feature 80)', () => {
  it('FR-002 every encrypted data class names threat, owner, store, versioning, search, backup, failure and recovery', () => {
    expect(DATA_CLASS_ENCRYPTION_POLICIES.length).toBeGreaterThan(0);
    for (const p of DATA_CLASS_ENCRYPTION_POLICIES)
      expect([p.data_class, policyProblems(p)]).toEqual([p.data_class, []]);
  });

  it('FR-002 data classes are unique and resolvable', () => {
    const names = DATA_CLASS_ENCRYPTION_POLICIES.map((p) => p.data_class);
    expect(new Set(names).size).toBe(names.length);
    expect(policyFor('MEDICAL_RECORD')?.algorithm).toBe('AES-256-GCM');
    expect(policyFor('NOPE')).toBeUndefined();
  });

  it('FR-002 every declared call site exists and uses encryption', () => {
    expect(Array.from(DATA_CLASS_ENCRYPTION_POLICIES).length).toBeGreaterThan(
      0,
    );
    for (const p of DATA_CLASS_ENCRYPTION_POLICIES)
      for (const site of p.call_sites) {
        const file = path.join(BACKEND_ROOT, path.relative('backend', site));
        expect([site, existsSync(file)]).toEqual([site, true]);
        expect(readFileSync(file, 'utf8')).toMatch(
          /encrypt|Encryption|ENCRYPTION_KEY/,
        );
      }
  });

  it('FR-006 no data class is searchable without a documented leakage', () => {
    expect(Array.from(DATA_CLASS_ENCRYPTION_POLICIES).length).toBeGreaterThan(
      0,
    );
    for (const p of DATA_CLASS_ENCRYPTION_POLICIES)
      if (p.searchable) expect(p.searchable.leakage.trim()).not.toBe('');
  });
});
