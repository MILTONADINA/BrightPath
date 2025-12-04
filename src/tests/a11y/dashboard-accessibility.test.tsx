/**
 * Dashboard Routes Accessibility Tests
 * Tests critical dashboard routes for WCAG 2.2 AA compliance
 */

import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';
import { axe } from './axe-helper';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

expect.extend(toHaveNoViolations);

// Mock Supabase client
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}));

// Mock AuthContext
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'test-user' },
    profile: { id: 'test-profile', school_id: 'test-school' },
    roles: ['admin'],
    isLoading: false,
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Mock ThemeProvider
vi.mock('@/components/ui/theme-provider', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const renderWithProviders = (component: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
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

// Run sequentially to avoid axe concurrency issues
describe('Dashboard Routes Accessibility Tests', () => {
  describe('Students page', () => {
    it('should have no accessibility violations', async () => {
      const StudentsModule = await import('@/pages/Students');
      const Students = StudentsModule.default || StudentsModule;
      const { container } = renderWithProviders(<Students />);

      // Wait for component to fully render
      await new Promise(resolve => setTimeout(resolve, 100));

      const results = await axe(container, {
        rules: { 'color-contrast': { enabled: true } },
        tags: ['wcag2a', 'wcag2aa'],
      });

      const criticalViolations = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(criticalViolations.length).toBe(0);
    }, 60000); // Increased timeout for axe-core analysis

    it('should have accessible form controls', async () => {
      const StudentsModule = await import('@/pages/Students');
      const Students = StudentsModule.default || StudentsModule;
      const { container } = renderWithProviders(<Students />);

      const results = await axe(container, {
        rules: {
          'label': { enabled: true },
          'color-contrast': { enabled: true },
        },
      });

      const formViolations = results.violations.filter(
        (v) => v.id === 'label' || v.id === 'select-name'
      );
      expect(formViolations.length).toBe(0);
    }, 30000); // Increased timeout for axe-core analysis

    it('should have accessible buttons with aria-labels', async () => {
      const StudentsModule = await import('@/pages/Students');
      const Students = StudentsModule.default || StudentsModule;
      const { container } = renderWithProviders(<Students />);

      const results = await axe(container, {
        rules: {
          'button-name': { enabled: true },
          'color-contrast': { enabled: true },
        },
      });

      const buttonViolations = results.violations.filter(
        (v) => v.id === 'button-name'
      );
      expect(buttonViolations.length).toBe(0);
    }, 30000); // Increased timeout for axe-core analysis
  });

  describe('Staff page', () => {
    it('should have no accessibility violations', async () => {
      const StaffModule = await import('@/pages/Staff');
      const Staff = StaffModule.default || StaffModule;
      const { container } = renderWithProviders(<Staff />);

      const results = await axe(container, {
        rules: { 'color-contrast': { enabled: true } },
        tags: ['wcag2a', 'wcag2aa'],
      });

      const criticalViolations = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );

      // Log violations for debugging
      if (criticalViolations.length > 0) {
        console.log('Staff page critical violations:', JSON.stringify(criticalViolations.map(v => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          nodes: v.nodes.map(n => ({
            target: n.target,
            html: n.html?.substring(0, 200),
            failureSummary: n.failureSummary
          }))
        })), null, 2));
      }

      expect(criticalViolations.length).toBe(0);
    });
  });

  describe('Forms accessibility', () => {
    it('should have accessible form inputs', async () => {
      const { TextField } = await import('@/components/forms/TextField');
      const { container } = render(
        <TextField
          id="test-input"
          label="Test Input"
          placeholder="Enter text"
          required
        />
      );

      const results = await axe(container, {
        rules: {
          'label': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });

    it('should announce form errors to screen readers', async () => {
      const { TextField } = await import('@/components/forms/TextField');
      const { container } = render(
        <TextField
          id="test-input-error"
          label="Test Input"
          error="This field is required"
        />
      );

      const results = await axe(container, {
        rules: {
          'aria-required-attr': { enabled: true },
          'aria-valid-attr': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('Tables accessibility', () => {
    it('should have accessible table structure', async () => {
      const { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } = await import('@/components/ui/table');

      const { container } = render(
        <Table role="table" aria-label="Test table">
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Test Item</TableCell>
              <TableCell>Active</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      );

      const results = await axe(container, {
        rules: {
          'table-fake-caption': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });
});

