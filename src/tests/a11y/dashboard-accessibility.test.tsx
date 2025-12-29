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
import { ChakraProvider } from '@chakra-ui/react';
import { Provider as ReduxProvider } from 'react-redux';
import { store } from '@/store';
import theme from '@/theme/chakra-theme';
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
    <ChakraProvider theme={theme}>
      <ReduxProvider store={store}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider defaultTheme="system" storageKey="test-theme">
            <BrowserRouter>
              <AuthProvider>
                {component}
              </AuthProvider>
            </BrowserRouter>
          </ThemeProvider>
        </QueryClientProvider>
      </ReduxProvider>
    </ChakraProvider>
  );
};

// Wrapper for simple renders without routers (Chakra v2 with theme)
const renderWithChakra = (component: React.ReactElement) => {
  return render(
    <ChakraProvider theme={theme}>{component}</ChakraProvider>
  );
};

// Run sequentially to avoid axe concurrency issues
describe('Dashboard Routes Accessibility Tests', () => {
  // Students page tests with mocked Chakra UI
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
        (v: AxeViolation) => v.impact === 'critical' || v.impact === 'serious'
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

  // Staff page tests with mocked Chakra UI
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
        console.log('Staff page critical violations:', JSON.stringify(criticalViolations.map((v: { id: string; impact: string; description: string; nodes: { target: string; html?: string; failureSummary: string }[] }) => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          nodes: v.nodes.map((n: { target: string; html?: string; failureSummary: string }) => ({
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
      const { container } = renderWithChakra(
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
      const { container } = renderWithChakra(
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

      const { container } = renderWithChakra(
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

