/**
 * FR-028 (R5) — the portal's payment-plan surface is removed.
 *
 * POST /finance/payment-plans, PATCH /finance/payment-plans/:planId/installments/:id
 * and POST /finance/payments/pending are legacy school-fee writers that the
 * FR-028 disposition classes DISABLE-SPEC (FR-013, BP-RELEASE-AC-001), so the
 * portal must offer no caller for them and /finance/payment-plans must render
 * the read-only disabled notice instead of the plans manager.
 *
 * The route table is inspection only here: the backend admission guard and
 * capabilities remain authoritative, and the notice itself calls no API.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// Records what the real finance route table mounts, without loading pages.
const mounts = vi.hoisted(() => [] as Array<{ path: string; lazyName?: string }>);

vi.mock('@/utils/lazyWithRetry', () => ({
  lazyWithRetry: (factory: () => Promise<unknown>, name: string) => {
    const Lazy = () => null;
    return Object.assign(Lazy, { lazyName: name, lazyFactory: factory });
  },
}));

vi.mock('@/routes/route-helpers', () => ({
  rbacRoute: (path: string, Component: { lazyName?: string }) => {
    mounts.push({ path, lazyName: Component?.lazyName });
    return { path, element: null };
  },
  createRBACRoute: (path: string) => ({ rbacPath: path }),
  RoleBasedLayout: () => null,
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

import { financeRoutes } from '@/routes/finance.routes';
import PaymentPlansDisabledPage from '@/pages/finance/adjustments/PaymentPlansDisabledPage';
import * as financialApi from '@/lib/api/financial';

describe('FR-028 R5 payment plans are a disabled surface', () => {
  it('mounts the disabled notice at /finance/payment-plans, not the plans manager', () => {
    expect(financeRoutes.some((route) => route.path === '/finance/payment-plans')).toBe(true);

    const plan = mounts.find((mount) => mount.path === '/finance/payment-plans');
    expect(plan).toBeDefined();
    expect(plan?.lazyName).toBe('PaymentPlansDisabledPage');
    expect(mounts.some((mount) => mount.lazyName === 'PaymentPlansManager')).toBe(false);
  });

  it('states that payment plans are not available in this release and offers no action', () => {
    const { container } = render(<PaymentPlansDisabledPage />);

    expect(
      screen.getByText(/Payment plans are not available in this release/),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Payment plan agreements' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Payment plan agreements' })).toBeInTheDocument();
    expect(container.querySelectorAll('button, input, select, textarea')).toHaveLength(0);
  });

  it('keeps no plan-create, installment-mark or pending-payment caller in the client', () => {
    // These wrappers were the portal's callers of the disabled legacy writers.
    expect('createPaymentPlan' in financialApi).toBe(false);
    expect('updatePaymentPlanProgress' in financialApi).toBe(false);
    expect('recordInstallmentPayment' in financialApi).toBe(false);
    expect('createPendingPayment' in financialApi).toBe(false);
  });
});
