/**
 * Form Components Accessibility Tests
 * Tests form components for WCAG 2.2 AA compliance
 */

import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';
import { axe } from './axe-helper';
import React from 'react';

expect.extend(toHaveNoViolations);

// Run sequentially to avoid axe concurrency issues
describe('Form Components Accessibility Tests', () => {
  describe('TextField component', () => {
    it('should have proper label association', async () => {
      const { TextField } = await import('@/components/forms/TextField');
      const { container } = render(
        <TextField
          id="test-field"
          label="Test Field"
          placeholder="Enter value"
        />
      );

      const results = await axe(container, {
        rules: {
          'label': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });

    it('should announce errors with aria attributes', async () => {
      const { TextField } = await import('@/components/forms/TextField');
      const { container } = render(
        <TextField
          id="test-field-error"
          label="Test Field"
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

    it('should have accessible required field indicators', async () => {
      const { TextField } = await import('@/components/forms/TextField');
      const { container } = render(
        <TextField
          id="test-field-required"
          label="Required Field"
          required
        />
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  describe('DateField component', () => {
    it('should have accessible date picker', async () => {
      const { DateField } = await import('@/components/forms/DateField');
      const { container } = render(
        <DateField
          id="test-date"
          label="Select Date"
          placeholder="Pick a date"
        />
      );

      // Wait for component to fully render
      await new Promise(resolve => setTimeout(resolve, 100));

      const results = await axe(container, {
        rules: {
          'label': { enabled: true },
          'color-contrast': { enabled: false },
        },
      });

      expect(results).toHaveNoViolations();
    }, 60000); // Increased timeout for axe-core analysis
  });

  describe('FormMessage component', () => {
    it('should announce errors with role="alert"', async () => {
      const { FormMessage, Form, FormField, FormItem, FormLabel, FormControl } = await import('@/components/ui/form');
      const { useForm } = await import('react-hook-form');

      const TestForm = () => {
        const form = useForm({
          defaultValues: { testField: '' }
        });

        return (
          <Form {...form}>
            <FormField
              control={form.control}
              name="testField"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Test Field</FormLabel>
                  <FormControl>
                    <input {...field} />
                  </FormControl>
                  <FormMessage>This field is required</FormMessage>
                </FormItem>
              )}
            />
          </Form>
        );
      };

      const { container } = render(<TestForm />);

      const results = await axe(container, {
        rules: {
          'aria-required-attr': { enabled: true },
        },
      });

      expect(results).toHaveNoViolations();
    });
  });

  describe('StudentFormValidated component', () => {
    it('should have accessible form structure', async () => {
      const { StudentFormValidated } = await import('@/components/students/StudentFormValidated');
      const mockOnSubmit = vi.fn();
      const { container } = render(
        <StudentFormValidated onSubmit={mockOnSubmit} />
      );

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

  describe('StaffFormValidated component', () => {
    it('should have accessible form structure', async () => {
      const { StaffFormValidated } = await import('@/components/staff/StaffFormValidated');
      const mockOnSubmit = vi.fn();
      const mockDepartments = [{ id: '1', name: 'Math' }];
      const { container } = render(
        <StaffFormValidated
          onSubmit={mockOnSubmit}
          departments={mockDepartments}
        />
      );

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
});

