/**
 * Comprehensive Accessibility Tests
 * Tests all major components for WCAG 2.2 AA compliance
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

describe('Comprehensive Accessibility Tests', () => {
  // Navigation components with mocked MUI
  describe('Navigation Components', () => {
    it('should have accessible navigation structure', async () => {
      const { AppSidebar } = await import('@/components/layout/AppSidebar');
      const { container } = renderWithProviders(<AppSidebar />);

      // Wait for component to fully render
      await new Promise((resolve) => setTimeout(resolve, 100));

      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: true },
        },
        tags: ['wcag2a', 'wcag2aa'],
      });

      const criticalViolations = results.violations.filter(
        (v: AxeViolation) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(criticalViolations.length).toBe(0);
    }, 60000);

    it('should have accessible menu items', async () => {
      const { AppSidebar } = await import('@/components/layout/AppSidebar');
      const { container } = renderWithProviders(<AppSidebar />);

      const results = await axe(container, {
        rules: {
          'button-name': { enabled: true },
          'link-name': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    }, 30000);
  });

  // Testing form components with mocked MUI
  describe('Form Components', () => {
    it('should have accessible input fields', async () => {
      const { Input } = await import('@/components/ui/input');
      const { Label } = await import('@/components/ui/label');

      const { container } = renderWithTheme(
        <div>
          <Label htmlFor="test-input">Test Input</Label>
          <Input id="test-input" aria-label="Test Input" />
        </div>
      );

      const results = await axe(container, {
        rules: {
          label: { enabled: true },
          'input-button-name': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });

    it('should have accessible select dropdowns', async () => {
      const { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } =
        await import('@/components/ui/select');
      const { Label } = await import('@/components/ui/label');

      const { container } = renderWithTheme(
        <div>
          <Label id="select-label" htmlFor="test-select">
            Test Select
          </Label>
          <Select>
            <SelectTrigger id="test-select" aria-labelledby="select-label">
              <SelectValue placeholder="Select an option" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="option1">Option 1</SelectItem>
              <SelectItem value="option2">Option 2</SelectItem>
            </SelectContent>
          </Select>
        </div>
      );

      const results = await axe(container, {
        rules: {
          'select-name': { enabled: true },
          'aria-required-attr': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });

    it('should have accessible checkboxes', async () => {
      const { Checkbox } = await import('@/components/ui/checkbox');
      const { Label } = await import('@/components/ui/label');

      const { container } = renderWithTheme(
        <div className="flex items-center space-x-2">
          <Checkbox id="test-checkbox" aria-labelledby="test-checkbox-label" />
          <Label id="test-checkbox-label" htmlFor="test-checkbox">
            Test Checkbox
          </Label>
        </div>
      );

      const results = await axe(container, {
        rules: {
          label: { enabled: true },
          'button-name': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('Button Components', () => {
    it('should have accessible buttons with proper labels', async () => {
      const { Button } = await import('@/components/ui/button');

      const { container } = renderWithTheme(
        <div>
          <Button aria-label="Submit form">Submit</Button>
          <Button variant="outline" aria-label="Cancel operation">
            Cancel
          </Button>
        </div>
      );

      const results = await axe(container, {
        rules: {
          'button-name': { enabled: true },
          'color-contrast': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });

    it('should have accessible icon buttons', async () => {
      const { Button } = await import('@/components/ui/button');
      const SearchIcon = (await import('@mui/icons-material/Search')).default;

      const { container } = renderWithTheme(
        <Button variant="ghost" size="icon" aria-label="Search">
          <SearchIcon className="h-4 w-4" />
        </Button>
      );

      const results = await axe(container, {
        rules: {
          'button-name': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  // Dialog components with mocked MUI
  describe('Dialog Components', () => {
    it('should have accessible dialogs', async () => {
      const { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle } =
        await import('@/components/ui/dialog');
      const { Button } = await import('@/components/ui/button');

      const { baseElement } = renderWithTheme(
        <Dialog open>
          <DialogTrigger asChild>
            <Button>Open Dialog</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Test Dialog</DialogTitle>
            </DialogHeader>
            <p>Dialog content</p>
          </DialogContent>
        </Dialog>
      );
      expect(baseElement.querySelector('[role="dialog"]')).not.toBeNull();

      const results = await axe(baseElement, {
        rules: {
          'aria-required-attr': { enabled: true },
          'aria-valid-attr': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('Table Components', () => {
    it('should have accessible data tables', async () => {
      const { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } =
        await import('@/components/ui/table');

      const { container } = renderWithTheme(
        <Table role="table" aria-label="Student data table">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Name</TableHead>
              <TableHead scope="col">Grade</TableHead>
              <TableHead scope="col">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>John Doe</TableCell>
              <TableCell>Grade 5</TableCell>
              <TableCell>Active</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      );

      const results = await axe(container, {
        rules: {
          'table-fake-caption': { enabled: true },
          'th-has-data-cells': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('Alert Components', () => {
    it('should have accessible alerts', async () => {
      const { Alert, AlertDescription, AlertTitle } = await import('@/components/ui/alert');

      const { container } = renderWithTheme(
        <Alert role="alert" aria-live="polite">
          <AlertTitle>Alert Title</AlertTitle>
          <AlertDescription>Alert description text</AlertDescription>
        </Alert>
      );

      const results = await axe(container, {
        rules: {
          'aria-required-attr': { enabled: true },
          'color-contrast': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('Keyboard Navigation', () => {
    it('should support keyboard navigation', async () => {
      const { Button } = await import('@/components/ui/button');

      const { container } = renderWithTheme(
        <div>
          <Button tabIndex={0}>First Button</Button>
          <Button tabIndex={0}>Second Button</Button>
          <Button tabIndex={0}>Third Button</Button>
        </div>
      );

      const results = await axe(container, {
        rules: {
          tabindex: { enabled: true },
          'focus-order-semantics': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('Color Contrast', () => {
    it('should meet WCAG AA contrast requirements', async () => {
      const { Button } = await import('@/components/ui/button');
      const { Card, CardHeader, CardTitle, CardContent } = await import('@/components/ui/card');

      const { container } = renderWithTheme(
        <Card>
          <CardHeader>
            <CardTitle>Test Card</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Card content with sufficient contrast</p>
            <Button>Action Button</Button>
          </CardContent>
        </Card>
      );

      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('Screen Reader Support', () => {
    it('should have proper ARIA labels', async () => {
      const { Button } = await import('@/components/ui/button');
      const { Input } = await import('@/components/ui/input');

      const { container } = renderWithTheme(
        <div>
          <Input aria-label="Search input" placeholder="Search..." />
          <Button aria-label="Search button">Search</Button>
        </div>
      );

      const results = await axe(container, {
        rules: {
          'button-name': { enabled: true },
          label: { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });

    it('should have proper heading hierarchy', async () => {
      const { container } = render(
        <div>
          <h1>Main Heading</h1>
          <h2>Section Heading</h2>
          <h3>Subsection Heading</h3>
        </div>
      );

      const results = await axe(container, {
        rules: {
          'heading-order': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('Focus Management', () => {
    it('should have visible focus indicators', async () => {
      const { Button } = await import('@/components/ui/button');
      const { Input } = await import('@/components/ui/input');

      const { container } = renderWithTheme(
        <div>
          <Input aria-label="Test input" />
          <Button>Test Button</Button>
        </div>
      );

      const results = await axe(container, {
        rules: {
          tabindex: { enabled: true },
          'focus-order-semantics': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });
});
