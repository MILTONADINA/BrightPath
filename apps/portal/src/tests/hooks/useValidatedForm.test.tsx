/**
 * Tests for useValidatedForm hook and helpers
 *
 * Tests form validation, submission, error handling, and helper components/functions.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { z } from 'zod';

// Mock useToast
const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

// Mock validateWithErrors to avoid Zod instanceof issues in test env
const mockValidateWithErrors = vi.fn();
vi.mock('@/lib/validations', () => ({
  validateWithErrors: (...args: unknown[]) => mockValidateWithErrors(...args),
}));

import { useValidatedForm, FieldError, getValidatedInputProps } from '@/hooks/useValidatedForm';

// Real schema for the hook's ZodSchema<T> contract; validation itself is
// driven by the mocked validateWithErrors above.
const testSchema = z.object({
  name: z.string(),
  email: z.string(),
  age: z.number().optional(),
});

type TestForm = z.infer<typeof testSchema>;

describe('useValidatedForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: validation succeeds
    mockValidateWithErrors.mockImplementation((_schema: unknown, data: unknown) => ({
      success: true,
      data,
    }));
  });

  it('initializes with empty values by default', () => {
    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({ schema: testSchema, onSubmit })
    );

    expect(result.current.values).toEqual({});
    expect(result.current.errors).toEqual({});
    expect(result.current.isSubmitting).toBe(false);
  });

  it('initializes with provided initial values', () => {
    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({
        schema: testSchema,
        onSubmit,
        initialValues: { name: 'John', email: 'john@test.com' },
      })
    );

    expect(result.current.values.name).toBe('John');
    expect(result.current.values.email).toBe('john@test.com');
  });

  it('updates values on handleChange', () => {
    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({ schema: testSchema, onSubmit })
    );

    act(() => {
      result.current.handleChange('name', 'Alice' as unknown as TestForm[keyof TestForm]);
    });

    expect(result.current.values.name).toBe('Alice');
  });

  it('clears field error when value changes', async () => {
    const onSubmit = vi.fn();
    // First call: fail validation
    mockValidateWithErrors.mockReturnValueOnce({
      success: false,
      errors: { name: 'Name is required', email: 'Email is required' },
    });

    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({ schema: testSchema, onSubmit })
    );

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(Object.keys(result.current.errors).length).toBeGreaterThan(0);

    act(() => {
      result.current.handleChange('name', 'Alice' as unknown as TestForm[keyof TestForm]);
    });

    expect(result.current.errors.name).toBeUndefined();
    // email error should still be there
    expect(result.current.errors.email).toBe('Email is required');
  });

  it('shows validation errors on invalid submit', async () => {
    mockValidateWithErrors.mockReturnValueOnce({
      success: false,
      errors: { name: 'Name is required' },
    });

    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({ schema: testSchema, onSubmit })
    );

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Validation Error', variant: 'destructive' })
    );
  });

  it('calls onSubmit with valid data', async () => {
    const validData = { name: 'Alice', email: 'alice@test.com' };
    mockValidateWithErrors.mockReturnValueOnce({ success: true, data: validData });

    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({
        schema: testSchema,
        onSubmit,
        initialValues: validData,
      })
    );

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(onSubmit).toHaveBeenCalledWith(validData);
    expect(result.current.errors).toEqual({});
  });

  it('prevents default on form event', async () => {
    mockValidateWithErrors.mockReturnValueOnce({
      success: true,
      data: { name: 'Alice', email: 'alice@test.com' },
    });

    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({
        schema: testSchema,
        onSubmit,
        initialValues: { name: 'Alice', email: 'alice@test.com' },
      })
    );

    const preventDefault = vi.fn();
    await act(async () => {
      await result.current.handleSubmit({ preventDefault } as unknown as React.FormEvent);
    });

    expect(preventDefault).toHaveBeenCalled();
  });

  it('handles submission errors', async () => {
    mockValidateWithErrors.mockReturnValueOnce({
      success: true,
      data: { name: 'Alice', email: 'alice@test.com' },
    });

    const onSubmit = vi.fn().mockRejectedValueOnce(new Error('Server error'));
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({
        schema: testSchema,
        onSubmit,
        initialValues: { name: 'Alice', email: 'alice@test.com' },
      })
    );

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Error', description: 'Server error' })
    );
    expect(result.current.isSubmitting).toBe(false);
  });

  it('handles non-Error throw in onSubmit', async () => {
    mockValidateWithErrors.mockReturnValueOnce({
      success: true,
      data: { name: 'Alice', email: 'alice@test.com' },
    });

    const onSubmit = vi.fn().mockRejectedValueOnce('string error');
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({
        schema: testSchema,
        onSubmit,
        initialValues: { name: 'Alice', email: 'alice@test.com' },
      })
    );

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'Submission failed' })
    );
  });

  it('resets form to initial values', () => {
    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({
        schema: testSchema,
        onSubmit,
        initialValues: { name: 'Alice' },
      })
    );

    act(() => {
      result.current.handleChange('name', 'Bob' as unknown as TestForm[keyof TestForm]);
    });
    expect(result.current.values.name).toBe('Bob');

    act(() => {
      result.current.reset();
    });
    expect(result.current.values.name).toBe('Alice');
    expect(result.current.errors).toEqual({});
  });

  it('getFieldError returns error for field', async () => {
    mockValidateWithErrors.mockReturnValueOnce({
      success: false,
      errors: { name: 'Name is required', email: 'Email required' },
    });

    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({ schema: testSchema, onSubmit })
    );

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(result.current.getFieldError('name')).toBe('Name is required');
    expect(result.current.getFieldError('email')).toBe('Email required');
  });

  it('hasError returns boolean', async () => {
    mockValidateWithErrors.mockReturnValueOnce({
      success: false,
      errors: { name: 'Name is required' },
    });

    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({ schema: testSchema, onSubmit })
    );

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(result.current.hasError('name')).toBe(true);
    expect(result.current.hasError('age')).toBe(false);
  });
});

describe('FieldError component', () => {
  it('renders nothing when no error', () => {
    const { container } = render(<FieldError />);
    expect(container.innerHTML).toBe('');
  });

  it('renders error message', () => {
    render(<FieldError error="Name is required" id="name-error" />);
    const el = screen.getByRole('alert');
    expect(el).toBeDefined();
    expect(el.textContent).toBe('Name is required');
    expect(el.id).toBe('name-error');
  });

  it('has accessible attributes', () => {
    render(<FieldError error="Invalid" id="test-err" />);
    const el = screen.getByRole('alert');
    expect(el.getAttribute('aria-live')).toBe('polite');
    expect(el.getAttribute('aria-atomic')).toBe('true');
  });
});

describe('getValidatedInputProps', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockValidateWithErrors.mockImplementation((_schema: unknown, data: unknown) => ({
      success: true,
      data,
    }));
  });

  it('returns value and onChange for a field', () => {
    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({
        schema: testSchema,
        onSubmit,
        initialValues: { name: 'Alice' },
      })
    );

    const props = getValidatedInputProps<TestForm>('name', result.current);
    expect(props.value).toBe('Alice');
    expect(typeof props.onChange).toBe('function');
    expect(props.error).toBe(false);
    expect(props['aria-invalid']).toBe(false);
  });

  it('returns empty string for null/undefined values', () => {
    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({ schema: testSchema, onSubmit })
    );

    const props = getValidatedInputProps<TestForm>('name', result.current);
    expect(props.value).toBe('');
  });

  it('marks error and aria-invalid when field has error', async () => {
    mockValidateWithErrors.mockReturnValueOnce({
      success: false,
      errors: { name: 'Name is required' },
    });

    const onSubmit = vi.fn();
    const { result } = renderHook(() =>
      useValidatedForm<TestForm>({ schema: testSchema, onSubmit })
    );

    await act(async () => {
      await result.current.handleSubmit();
    });

    const props = getValidatedInputProps<TestForm>('name', result.current);
    expect(props.error).toBe(true);
    expect(props['aria-invalid']).toBe(true);
    expect(props['aria-describedby']).toBe('name-error');
  });
});
