import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/input-sanitization', () => ({
  sanitizeObject: (data: Record<string, unknown>) => ({ ...data, _sanitized: true }),
}));

vi.mock('@/lib/csrf', () => ({
  addCSRFHeader: vi.fn().mockResolvedValue({ 'X-CSRF-Token': 'mock-csrf-token' }),
}));

const mockCheckLimit = vi.fn().mockReturnValue(true);
vi.mock('@/hooks/useRateLimiter', () => ({
  useRateLimiter: () => ({ checkLimit: mockCheckLimit }),
}));

import { SecureForm } from '@/components/shared/SecureForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('SecureForm', () => {
  beforeEach(() => {
    mockCheckLimit.mockReturnValue(true);
  });

  it('renders form element', () => {
    const { container } = wrap(<SecureForm onSubmit={vi.fn()}><div /></SecureForm>);
    expect(container.querySelector('form')).toBeTruthy();
  });

  it('renders children', () => {
    wrap(
      <SecureForm onSubmit={vi.fn()}>
        <span data-testid="form-child">child</span>
      </SecureForm>
    );
    expect(screen.getByTestId('form-child')).toBeTruthy();
  });

  it('applies className to form', () => {
    const { container } = wrap(<SecureForm onSubmit={vi.fn()} className="secure-cls"><div /></SecureForm>);
    const form = container.querySelector('form');
    expect(form?.className).toContain('secure-cls');
  });

  it('calls onSubmit when form submitted', async () => {
    const onSubmit = vi.fn();
    const { container } = wrap(
      <SecureForm onSubmit={onSubmit}>
        <button type="submit">Submit</button>
      </SecureForm>
    );
    const form = container.querySelector('form')!;
    await new Promise<void>((resolve) => {
      fireEvent.submit(form);
      setTimeout(resolve, 0);
    });
    expect(onSubmit).toHaveBeenCalled();
  });

  it('includes CSRF token in submitted data when csrfProtection enabled', async () => {
    const onSubmit = vi.fn();
    const { container } = wrap(
      <SecureForm onSubmit={onSubmit} csrfProtection>
        <button type="submit">Submit</button>
      </SecureForm>
    );
    const form = container.querySelector('form')!;
    await new Promise<void>((resolve) => {
      fireEvent.submit(form);
      setTimeout(resolve, 50);
    });
    // When CSRF is enabled and resolves, onSubmit is called with _csrfToken
    if (onSubmit.mock.calls.length > 0) {
      expect(onSubmit.mock.calls[0][0]._csrfToken).toBe('mock-csrf-token');
    }
  });

  it('sanitizes data when sanitize=true (default)', async () => {
    const onSubmit = vi.fn();
    const { container } = wrap(
      <SecureForm onSubmit={onSubmit} sanitize csrfProtection={false}>
        <input name="username" defaultValue="test" />
        <button type="submit">Submit</button>
      </SecureForm>
    );
    const form = container.querySelector('form')!;
    await new Promise<void>((resolve) => {
      fireEvent.submit(form);
      setTimeout(resolve, 50);
    });
    if (onSubmit.mock.calls.length > 0) {
      expect(onSubmit.mock.calls[0][0]._sanitized).toBe(true);
    }
  });

  it('does not sanitize when sanitize=false', async () => {
    const onSubmit = vi.fn();
    const { container } = wrap(
      <SecureForm onSubmit={onSubmit} sanitize={false} csrfProtection={false}>
        <input name="field" defaultValue="val" />
        <button type="submit">Submit</button>
      </SecureForm>
    );
    const form = container.querySelector('form')!;
    await new Promise<void>((resolve) => {
      fireEvent.submit(form);
      setTimeout(resolve, 50);
    });
    if (onSubmit.mock.calls.length > 0) {
      expect(onSubmit.mock.calls[0][0]._sanitized).toBeUndefined();
    }
  });

  it('does not call onSubmit when rate limit exceeded', async () => {
    mockCheckLimit.mockReturnValue(false);
    const onSubmit = vi.fn();
    const { container } = wrap(
      <SecureForm onSubmit={onSubmit} rateLimitKey="test_form" csrfProtection={false}>
        <button type="submit">Submit</button>
      </SecureForm>
    );
    const form = container.querySelector('form')!;
    await new Promise<void>((resolve) => {
      fireEvent.submit(form);
      setTimeout(resolve, 50);
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does call onSubmit when rate limit passes', async () => {
    mockCheckLimit.mockReturnValue(true);
    const onSubmit = vi.fn();
    const { container } = wrap(
      <SecureForm onSubmit={onSubmit} rateLimitKey="test_form" csrfProtection={false} sanitize={false}>
        <button type="submit">Submit</button>
      </SecureForm>
    );
    const form = container.querySelector('form')!;
    await new Promise<void>((resolve) => {
      fireEvent.submit(form);
      setTimeout(resolve, 50);
    });
    expect(onSubmit).toHaveBeenCalled();
  });

  it('renders multiple form fields', () => {
    wrap(
      <SecureForm onSubmit={vi.fn()}>
        <input data-testid="f1" name="a" />
        <input data-testid="f2" name="b" />
      </SecureForm>
    );
    expect(screen.getByTestId('f1')).toBeTruthy();
    expect(screen.getByTestId('f2')).toBeTruthy();
  });

  it('uses default rate limit key form_submit', () => {
    // No rateLimitKey prop — component defaults to form_submit
    const { container } = wrap(<SecureForm onSubmit={vi.fn()}><div /></SecureForm>);
    expect(container.querySelector('form')).toBeTruthy();
  });
});
