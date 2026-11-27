/**
 * FR-012 (BP-SAAS-TRIAL-001): no trial duration or free plan exists without
 * an approved offer, and a client plan request alone must not start or
 * convert a trial. The portal therefore exposes no client path that can
 * request a trial, free plan or tier activation.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import * as planService from '@/lib/entitlements/planService';
import * as offers from '@/lib/api/tenant/offers';

const SRC = resolve(__dirname, '../../..');
const read = (relative: string) => readFileSync(resolve(SRC, relative), 'utf8');

describe('FR-012 no client trial or free-plan activation', () => {
  it('planService and offers expose no subscribe/trial/activate function', () => {
    for (const mod of [planService, offers]) {
      const names = Object.keys(mod);
      expect(names.some((name) => /subscribe|trial|activate/i.test(name))).toBe(false);
    }
  });

  it.each([
    'lib/entitlements/planService.ts',
    'components/auth/SetupWizard.tsx',
    'components/onboarding/PlanStepAdapter.tsx',
    'lib/api/tenant/offers.ts',
  ])('%s carries no trial default and no activation request', (file) => {
    const source = read(file);
    expect(source).not.toMatch(/startTrial/);
    expect(source).not.toMatch(/trial_days\s*[:=]\s*\d/);
    expect(source).not.toMatch(/post\([^)]*['"`]\/entitlements\/subscription['"`]/);
    expect(source).not.toMatch(/resolveFreeStarterPlan/);
  });
});
