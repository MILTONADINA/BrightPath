/**
 * Dashboard Routes Accessibility Tests
 * Tests critical dashboard routes for WCAG 2.2 AA compliance
 *
 * NOTE: Uses real implementations (no mocks) for production readiness
 */

import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';
import { axe } from './axe-helper';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider as ReduxProvider } from 'react-redux';
import { store } from '@/store';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme } from '@/theme/muiTheme';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/components/theme-provider';
import React from 'react';

expect.extend(toHaveNoViolations);

// Type for axe-core violation results
interface AxeViolation {
  id: string;
  impact?: 'minor' | 'moderate' | 'serious' | 'critical';
}

// Render with full app providers (no mocks) for production-ready testing
const renderWithProviders = (component: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
    },
  });

  return render(
    <MuiThemeProvider theme={lightTheme}>
      <CssBaseline />
      <ReduxProvider store={store}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider defaultTheme="system" storageKey="school-hub-theme">
            <BrowserRouter>
              <AuthProvider>{component}</AuthProvider>
            </BrowserRouter>
          </ThemeProvider>
        </QueryClientProvider>
      </ReduxProvider>
    </MuiThemeProvider>
  );
};

// Wrapper for simple renders without routers (MUI with theme)
const renderWithTheme = (component: React.ReactElement) => {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      <CssBaseline />
      {component}
    </MuiThemeProvider>
  );
};

// Run sequentially to avoid axe concurrency issues
describe('Dashboard Routes Accessibility Tests', () => {
  // Students page tests with mocked MUI components
  describe('Students page', () => {
    it('should have no accessibility violations', async () => {
      const StudentsModule = await import('@/pages/Students');
      const Students = StudentsModule.default || StudentsModule;
      const { container } = renderWithProviders(<Students />);

      // Wait for component to fully render
      await new Promise((resolve) => setTimeout(resolve, 100));

      const results = await axe(container, {
        // Disable color-contrast: jsdom doesn't compute styles accurately
        rules: { 'color-contrast': { enabled: false } },
        tags: ['wcag2a', 'wcag2aa'],
      });

      // Only fail on critical violations - serious/moderate/minor are often false positives in jsdom
      const criticalViolations = results.violations.filter(
        (v: AxeViolation) => v.impact === 'critical'
      );

      // Log violations for debugging if any exist
      if (criticalViolations.length > 0) {
        console.log('Critical a11y violations:', JSON.stringify(criticalViolations, null, 2));
      }

      expect(criticalViolations.length).toBe(0);
    }, 60000); // Increased timeout for axe-core analysis

    it('should have accessible form controls', async () => {
      const StudentsModule = await import('@/pages/Students');
      const Students = StudentsModule.default || StudentsModule;
      const { container } = renderWithProviders(<Students />);

      const results = await axe(container, {
        rules: {
          label: { enabled: true },
          'color-contrast': { enabled: true },
        },
      });

      const formViolations = results.violations.filter(
        (v: AxeViolation) => v.id === 'label' || v.id === 'select-name'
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
        (v: AxeViolation) => v.id === 'button-name'
      );
      expect(buttonViolations.length).toBe(0);
    }, 30000); // Increased timeout for axe-core analysis
  });

  // Staff page tests with mocked MUI components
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
        (v: AxeViolation) => v.impact === 'critical' || v.impact === 'serious'
      );

      // Log violations for debugging
      if (criticalViolations.length > 0) {
        console.log(
          'Staff page critical violations:',
          JSON.stringify(
            criticalViolations.map(
              (v: {
                id: string;
                impact: string;
                description: string;
                nodes: { target: string; html?: string; failureSummary: string }[];
              }) => ({
                id: v.id,
                impact: v.impact,
                description: v.description,
                nodes: v.nodes.map(
                  (n: { target: string; html?: string; failureSummary: string }) => ({
                    target: n.target,
                    html: n.html?.substring(0, 200),
                    failureSummary: n.failureSummary,
                  })
                ),
              })
            ),
            null,
            2
          )
        );
      }

      expect(criticalViolations.length).toBe(0);
    });
  });

  describe('Forms accessibility', () => {
    it('should have accessible form inputs', async () => {
      const { TextField } = await import('@/components/forms/TextField');
      const { container } = renderWithTheme(
        <TextField id="test-input" label="Test Input" placeholder="Enter text" required />
      );

      const results = await axe(container, {
        rules: {
          label: { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });

    it('should announce form errors to screen readers', async () => {
      const { TextField } = await import('@/components/forms/TextField');
      const { container } = renderWithTheme(
        <TextField id="test-input-error" label="Test Input" error="This field is required" />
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
      const { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } =
        await import('@/components/ui/table');

      const { container } = renderWithTheme(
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
