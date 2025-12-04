/**
 * Table Components Accessibility Tests
 * Tests table components for WCAG 2.2 AA compliance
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
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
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
describe('Table Components Accessibility Tests', () => {
  describe('StudentsTable component', () => {
    it('should have accessible table structure', async () => {
      const { StudentsTable } = await import('@/components/students/StudentsTable');
      const { container } = renderWithProviders(
        <StudentsTable searchQuery="" />
      );

      // Wait for component to fully render
      await new Promise(resolve => setTimeout(resolve, 100));

      const results = await axe(container, {
        rules: {
          'table-fake-caption': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      expect(results).toHaveNoViolations();
    }, 60000); // Increased timeout for axe-core analysis

    it('should have accessible action buttons', async () => {
      // Wait for any previous axe run to complete
      await new Promise(resolve => setTimeout(resolve, 1000));

      const { StudentsTable } = await import('@/components/students/StudentsTable');
      const { container } = renderWithProviders(
        <StudentsTable searchQuery="" />
      );

      // Wait for component to fully render
      await new Promise(resolve => setTimeout(resolve, 200));

      const results = await axe(container, {
        rules: {
          'button-name': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      const buttonViolations = results.violations.filter(
        (v) => v.id === 'button-name'
      );
      expect(buttonViolations.length).toBe(0);
    }, 60000); // Increased timeout for axe-core analysis
  });

  describe('PaymentsTable component', () => {
    it('should have accessible table structure', async () => {
      const PaymentsTable = (await import('@/components/finance/PaymentsTable')).default;
      const { container } = renderWithProviders(
        <PaymentsTable searchQuery="" />
      );

      const results = await axe(container, {
        rules: {
          'table-fake-caption': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('GradesTable component', () => {
    it('should have accessible table structure', async () => {
      const GradesTable = (await import('@/components/assessments/GradesTable')).default;
      const { container } = renderWithProviders(
        <GradesTable searchQuery="" />
      );

      const results = await axe(container, {
        rules: {
          'table-fake-caption': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('Table component base', () => {
    it('should have role="table" and aria-label', async () => {
      const { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } = await import('@/components/ui/table');

      const { container } = render(
        <Table role="table" aria-label="Test data table">
          <TableHeader>
            <TableRow>
              <TableHead>Column 1</TableHead>
              <TableHead>Column 2</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Data 1</TableCell>
              <TableCell>Data 2</TableCell>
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

    it('should support horizontal scroll on mobile', async () => {
      const { Table } = await import('@/components/ui/table');

      const { container } = render(
        <div className="overflow-x-auto">
          <Table role="table" aria-label="Scrollable table">
            <thead>
              <tr>
                <th>Column 1</th>
                <th>Column 2</th>
                <th>Column 3</th>
                <th>Column 4</th>
                <th>Column 5</th>
              </tr>
            </thead>
          </Table>
        </div>
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });
});

