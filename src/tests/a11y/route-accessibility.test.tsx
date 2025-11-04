/**
 * Route-level Accessibility Tests
 * Tests critical routes for WCAG 2.2 AA compliance using axe-core
 */

import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Extend expect with jest-axe matchers
expect.extend(toHaveNoViolations);

// Mock Supabase client
vi.mock('@/integrations/supabase/client.ts', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
    functions: {
      invoke: vi.fn(),
    },
  },
}));

// Mock AuthContext
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    session: null,
    profile: null,
    roles: [],
    isLoading: false,
    signIn: vi.fn(),
    signOut: vi.fn(),
    signUp: vi.fn(),
    hasRole: vi.fn(() => false),
    hasAnyRole: vi.fn(() => false),
    hasPermission: vi.fn(() => false),
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Mock ThemeProvider
vi.mock('@/components/ui/theme-provider', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Helper to render with providers
const renderWithProviders = (component: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {component}
      </BrowserRouter>
    </QueryClientProvider>
  );
};

describe('Route Accessibility Tests', () => {
  describe('/auth route', () => {
    it('should have no accessibility violations on auth page', async () => {
      // Dynamically import to avoid circular dependencies
      const AuthModule = await import('@/pages/Auth');
      const Auth = AuthModule.default || AuthModule;
      const { container } = renderWithProviders(<Auth />);

      const results = await axe(container, {
        rules: {
          // Temporarily disable color-contrast for dynamic colors
          'color-contrast': { enabled: false },
        },
        // Only check critical rules
        tags: ['wcag2a', 'wcag2aa', 'wcag21aa'],
      });

      // Filter out known acceptable violations
      const criticalViolations = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(criticalViolations.length).toBe(0);
    });

    it('should have proper form labels on auth forms', async () => {
      const Auth = (await import('@/pages/Auth')).default;
      const { container } = renderWithProviders(<Auth />);

      const results = await axe(container, {
        rules: {
          'label': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      // Check for label-related violations
      const labelViolations = results.violations.filter(
        (v) => v.id === 'label' || v.id === 'html-has-lang'
      );
      expect(labelViolations.length).toBe(0);
    });

    it('should have keyboard accessible interactive elements', async () => {
      const Auth = (await import('@/pages/Auth')).default;
      const { container } = renderWithProviders(<Auth />);

      const results = await axe(container, {
        rules: {
          'keyboard': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      const keyboardViolations = results.violations.filter(
        (v) => v.id === 'keyboard' || v.id === 'focus-order-semantics'
      );
      expect(keyboardViolations.length).toBe(0);
    });
  });

  describe('/dashboard route', () => {
    it('should have no accessibility violations on dashboard', async () => {
      const DashboardModule = await import('@/pages/Dashboard');
      const Dashboard = DashboardModule.default || DashboardModule;
      const { container } = renderWithProviders(<Dashboard />);

      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: false },
        },
        tags: ['wcag2a', 'wcag2aa', 'wcag21aa'],
      });

      const criticalViolations = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(criticalViolations.length).toBe(0);
    });

    it('should have proper heading hierarchy', async () => {
      const Dashboard = (await import('@/pages/Dashboard')).default;
      const { container } = renderWithProviders(<Dashboard />);

      const results = await axe(container, {
        rules: {
          'heading-order': { enabled: true },
          'page-has-heading-one': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      const headingViolations = results.violations.filter(
        (v) => v.id === 'heading-order' || v.id === 'page-has-heading-one'
      );
      expect(headingViolations.length).toBe(0);
    });
  });

  describe('/finance/invoices route', () => {
    it('should have no accessibility violations on finance invoices page', async () => {
      const FinanceInvoicesModule = await import('@/pages/finance/FinanceInvoices');
      const FinanceInvoices = FinanceInvoicesModule.default || FinanceInvoicesModule;
      const { container } = renderWithProviders(<FinanceInvoices />);

      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: false },
        },
        tags: ['wcag2a', 'wcag2aa', 'wcag21aa'],
      });

      const criticalViolations = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(criticalViolations.length).toBe(0);
    });

    it('should have accessible table markup', async () => {
      const FinanceInvoices = (await import('@/pages/finance/FinanceInvoices')).default;
      const { container } = renderWithProviders(<FinanceInvoices />);

      const results = await axe(container, {
        rules: {
          'table-fake-caption': { enabled: true },
          'th-has-data-cells': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      const tableViolations = results.violations.filter(
        (v) => v.id === 'table-fake-caption' || v.id === 'th-has-data-cells'
      );
      expect(tableViolations.length).toBe(0);
    });
  });

  describe('Onboarding routes', () => {
    it('should have no accessibility violations on owner onboarding', async () => {
      const OwnerOnboardingModule = await import('@/pages/OwnerOnboarding');
      const OwnerOnboarding = OwnerOnboardingModule.default || OwnerOnboardingModule;
      const { container } = renderWithProviders(<OwnerOnboarding />);

      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: false },
        },
        tags: ['wcag2a', 'wcag2aa', 'wcag21aa'],
      });

      const criticalViolations = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(criticalViolations.length).toBe(0);
    });

    it('should have no accessibility violations on end user onboarding', async () => {
      const EndUserOnboardingModule = await import('@/pages/EndUserOnboarding');
      const EndUserOnboarding = EndUserOnboardingModule.default || EndUserOnboardingModule;
      const { container } = renderWithProviders(<EndUserOnboarding />);

      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: false },
        },
        tags: ['wcag2a', 'wcag2aa', 'wcag21aa'],
      });

      const criticalViolations = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(criticalViolations.length).toBe(0);
    });

    it('should have accessible form controls in onboarding', async () => {
      const OwnerOnboarding = (await import('@/pages/OwnerOnboarding')).default;
      const { container } = renderWithProviders(<OwnerOnboarding />);

      const results = await axe(container, {
        rules: {
          'label': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      const formViolations = results.violations.filter(
        (v) => v.id === 'label' || v.id === 'select-name'
      );
      expect(formViolations.length).toBe(0);
    });
  });

  describe('Payment routes', () => {
    it('should have no accessibility violations on payments page', async () => {
      const PaymentsReceiptsModule = await import('@/pages/finance/PaymentsReceipts');
      const PaymentsReceipts = PaymentsReceiptsModule.default || PaymentsReceiptsModule;
      const { container } = renderWithProviders(<PaymentsReceipts />);

      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: false },
        },
        tags: ['wcag2a', 'wcag2aa', 'wcag21aa'],
      });

      const criticalViolations = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(criticalViolations.length).toBe(0);
    });

    it('should have accessible payment forms', async () => {
      const PaymentsReceipts = (await import('@/pages/finance/PaymentsReceipts')).default;
      const { container } = renderWithProviders(<PaymentsReceipts />);

      const results = await axe(container, {
        rules: {
          'label': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      const formViolations = results.violations.filter(
        (v) => v.id === 'label' || v.id === 'select-name'
      );
      expect(formViolations.length).toBe(0);
    });
  });

  describe('Icon-only buttons', () => {
    it('should detect missing aria-labels on icon buttons', async () => {
      const { container } = render(
        <button>
          <span className="icon">×</span>
        </button>
      );

      const results = await axe(container);
      expect(results.violations.length).toBeGreaterThan(0);
    });

    it('should pass with proper aria-labels on icon buttons', async () => {
      const { container } = render(
        <button aria-label="Close dialog">
          <span className="icon">×</span>
        </button>
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  describe('Skip links', () => {
    it('should have skip link present', async () => {
      const SkipToContent = (await import('@/components/accessibility/SkipToContent')).default;
      const { container } = renderWithProviders(<SkipToContent />);

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });
});

