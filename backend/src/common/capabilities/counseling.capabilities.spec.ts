// INV-VERIFY-024-CLASS: Enumerates every counseling production file and asserts every COUNSELING_CAPABILITY handle it uses exists in the vocabulary.
import { PrismaService } from '../../prisma/prisma.service';
import { grantWorld } from '../../auth/role-grants/named-grant-route.spec-helper';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CounselingCapabilityService } from '../../counseling/counseling-capability.service';
import { COUNSELING_CAPABILITY } from '../../counseling/counseling-capability.service';
import { COUNSELING_CAPABILITIES } from './counseling.capabilities';

const COUNSELING_DIR = join(__dirname, '..', '..', 'counseling');

function counselingSourceFiles(): string[] {
  return readdirSync(COUNSELING_DIR)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))
    .map((f) => join(COUNSELING_DIR, f));
}

describe('FR-007: counseling capability vocabulary', () => {
  it('names each capability once, in the counseling namespace', () => {
    expect(new Set(COUNSELING_CAPABILITIES).size).toBe(
      COUNSELING_CAPABILITIES.length,
    );
    for (const id of COUNSELING_CAPABILITIES) {
      expect(id).toMatch(/^counseling\.[a-z]+\.[a-z]+$/);
    }
  });

  it('exposes exactly the closed ids through the named handles', () => {
    expect([...Object.values(COUNSELING_CAPABILITY)].sort()).toEqual(
      [...COUNSELING_CAPABILITIES].sort(),
    );
  });

  it('never names a role label as a capability', () => {
    const labels = ['counselor', 'principal', 'senior_master', 'admin'];
    expect(Array.from(COUNSELING_CAPABILITIES).length).toBeGreaterThan(0);
    for (const id of COUNSELING_CAPABILITIES) {
      for (const label of labels) expect(id).not.toContain(label);
    }
  });

  it('uses only named handles that exist in counseling code', () => {
    const used = new Set<string>();
    for (const file of counselingSourceFiles()) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/COUNSELING_CAPABILITY\.([A-Z_]+)/g)) {
        used.add(m[1]);
      }
    }
    expect(used.size).toBeGreaterThan(0);
    expect(
      [...used].filter((name) => !(name in COUNSELING_CAPABILITY)),
    ).toEqual([]);
  });

  it('grants no capability without a stored named grant', async () => {
    const service = new CounselingCapabilityService(
      grantWorld().db as PrismaService,
    );
    expect(Array.from(COUNSELING_CAPABILITIES).length).toBeGreaterThan(0);
    for (const id of COUNSELING_CAPABILITIES) {
      await expect(service.has('t', 'o', 'a', id)).resolves.toBe(false);
      await expect(service.organizationsWith('t', 'a', id)).resolves.toEqual(
        [],
      );
    }
  });
});
