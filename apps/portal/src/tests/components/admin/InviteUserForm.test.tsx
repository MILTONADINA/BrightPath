/**
 * Tests for InviteUserForm component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';
import React from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock username validation
const mockValidateUsername = vi.fn().mockResolvedValue({ valid: true, available: true });
vi.mock('@/lib/auth/usernameAuth', () => ({
  validateUsername: (...args: unknown[]) => mockValidateUsername(...args),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { InviteUserForm } from '@/components/admin/InviteUserForm';
import { inviteSchema } from '@/components/admin/InviteUserForm.types';

describe('InviteUserForm', () => {
  const mockOnSubmit = vi.fn();
  const mockOnCancel = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const renderForm = (props = {}) => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(InviteUserForm, {
          tenantId: 'tenant-123',
          isSubmitting: false,
          onSubmit: mockOnSubmit,
          onCancel: mockOnCancel,
          ...props,
        }),
      ),
    );
  };

  it('renders all form fields', () => {
    renderForm();
    expect(screen.getByLabelText(/username/i)).toBeTruthy();
    expect(screen.getByLabelText(/display name/i)).toBeTruthy();
    expect(screen.getByLabelText(/email/i)).toBeTruthy();
    expect(screen.getByLabelText(/phone/i)).toBeTruthy();
    expect(screen.getAllByText(/role/i).length).toBeGreaterThan(0);
  });

  it('renders submit and cancel buttons', () => {
    renderForm();
    expect(screen.getByText('Create Invitation')).toBeTruthy();
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows username help text', () => {
    renderForm();
    expect(screen.getByText(/3-20 characters/)).toBeTruthy();
  });

  it('shows email help text', () => {
    renderForm();
    expect(screen.getByText(/Required for account activation and sign in/)).toBeTruthy();
    expect(screen.getByLabelText(/email/i)).toBeRequired();
  });

  it('calls onCancel when cancel button is clicked', () => {
    renderForm();
    fireEvent.click(screen.getByText('Cancel'));
    expect(mockOnCancel).toHaveBeenCalled();
  });

  it('disables fields when isSubmitting is true', () => {
    renderForm({ isSubmitting: true });
    const usernameInput = screen.getByLabelText(/username/i);
    expect(usernameInput.hasAttribute('disabled')).toBe(true);
    const displayNameInput = screen.getByPlaceholderText('John Doe');
    expect(displayNameInput.hasAttribute('disabled')).toBe(true);
  });

  it('shows loading indicator when isSubmitting', () => {
    renderForm({ isSubmitting: true });
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('checks username availability after typing', async () => {
    renderForm();
    const usernameInput = screen.getByLabelText(/username/i);
    fireEvent.change(usernameInput, { target: { value: 'testuser' } });

    // Advance timer to trigger debounced check
    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    await waitFor(() => {
      expect(mockValidateUsername).toHaveBeenCalledWith('testuser', 'tenant-123');
    });
  });

  it('shows username available indicator', async () => {
    mockValidateUsername.mockResolvedValue({ valid: true, available: true });
    renderForm();
    const usernameInput = screen.getByLabelText(/username/i);
    fireEvent.change(usernameInput, { target: { value: 'testuser' } });

    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    await waitFor(() => {
      expect(screen.getByText(/Username available/)).toBeTruthy();
    });
  });

  it('shows username taken indicator', async () => {
    mockValidateUsername.mockResolvedValue({
      valid: true,
      available: false,
      error: 'Username already taken',
    });
    const { container } = renderForm();
    const usernameInput = screen.getByLabelText(/username/i);
    fireEvent.change(usernameInput, { target: { value: 'taken_user' } });

    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    await waitFor(() => {
      expect(mockValidateUsername).toHaveBeenCalledWith('taken_user', 'tenant-123');
    });
    expect(screen.queryByText(/Username already taken/)).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Create Invitation' }).hasAttribute('disabled')).toBe(true);

    fireEvent.change(screen.getByLabelText(/display name/i), {
      target: { value: 'Taken User' },
    });
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'taken@example.com' },
    });
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'Teacher' }));
    fireEvent.submit(container.querySelector('form')!);

    await act(async () => Promise.resolve());
    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('does not check username when less than 3 chars', async () => {
    renderForm();
    const usernameInput = screen.getByLabelText(/username/i);
    fireEvent.change(usernameInput, { target: { value: 'ab' } });

    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    expect(mockValidateUsername).not.toHaveBeenCalled();
  });

  it('does not check username when tenantId is undefined', async () => {
    renderForm({ tenantId: undefined });
    const usernameInput = screen.getByLabelText(/username/i);
    fireEvent.change(usernameInput, { target: { value: 'testuser' } });

    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    expect(mockValidateUsername).not.toHaveBeenCalled();
  });

  it('shows role options', () => {
    renderForm();
    // The select is rendered but options require interaction
    expect(screen.getByText(/Select role/i) || screen.getByText(/role/i)).toBeTruthy();
  });

  it('disables submit button when isSubmitting', () => {
    renderForm({ isSubmitting: true });
    const submitBtn = screen.getByText('Create Invitation').closest('button');
    expect(submitBtn?.hasAttribute('disabled')).toBe(true);
  });

  it('disables cancel button when isSubmitting', () => {
    renderForm({ isSubmitting: true });
    const cancelBtn = screen.getByText('Cancel').closest('button');
    expect(cancelBtn?.hasAttribute('disabled')).toBe(true);
  });

  describe('inviteSchema validation', () => {
    it('accepts the backend minimum username length', () => {
      const result = inviteSchema.safeParse({
        username: 'abc',
        display_name: 'Test',
        email: 'test@example.com',
        role: 'teacher',
      });
      expect(result.success).toBe(true);
    });

    it('validates username maximum length', () => {
      const result = inviteSchema.safeParse({
        username: 'a'.repeat(21),
        display_name: 'Test',
        email: 'test@example.com',
        role: 'teacher',
      });
      expect(result.success).toBe(false);
    });

    it('validates username characters', () => {
      const result = inviteSchema.safeParse({
        username: 'user name!',
        display_name: 'Test',
        email: 'test@example.com',
        role: 'teacher',
      });
      expect(result.success).toBe(false);
    });

    it('rejects dots even when the rest of the username is valid', () => {
      const result = inviteSchema.safeParse({
        username: 'john.doe_123',
        display_name: 'John Doe',
        email: 'test@example.com',
        role: 'teacher',
      });
      expect(result.success).toBe(false);
    });

    it('requires display_name', () => {
      const result = inviteSchema.safeParse({
        username: 'testuser',
        display_name: '',
        email: 'test@example.com',
        role: 'teacher',
      });
      expect(result.success).toBe(false);
    });

    it('requires role', () => {
      const result = inviteSchema.safeParse({
        username: 'testuser',
        display_name: 'Test User',
        email: 'test@example.com',
        role: '',
      });
      expect(result.success).toBe(false);
    });

    it('rejects empty email because the invitation cannot be redeemed', () => {
      const result = inviteSchema.safeParse({
        username: 'testuser',
        display_name: 'Test User',
        role: 'teacher',
        email: '',
      });
      expect(result.success).toBe(false);
    });

    it('rejects missing email because the invitation cannot be redeemed', () => {
      const result = inviteSchema.safeParse({
        username: 'testuser',
        display_name: 'Test User',
        role: 'teacher',
      });
      expect(result.success).toBe(false);
    });

    it('validates email format when provided', () => {
      const result = inviteSchema.safeParse({
        username: 'testuser',
        display_name: 'Test User',
        role: 'teacher',
        email: 'invalid-email',
      });
      expect(result.success).toBe(false);
    });

    it('accepts valid email', () => {
      const result = inviteSchema.safeParse({
        username: 'testuser',
        display_name: 'Test User',
        role: 'teacher',
        email: 'test@example.com',
      });
      expect(result.success).toBe(true);
    });

    it('accepts optional phone', () => {
      const result = inviteSchema.safeParse({
        username: 'testuser',
        display_name: 'Test User',
        email: 'test@example.com',
        role: 'teacher',
        phone: '+254700000000',
      });
      expect(result.success).toBe(true);
    });

    it('accepts optional tenant_note', () => {
      const result = inviteSchema.safeParse({
        username: 'testuser',
        display_name: 'Test User',
        email: 'test@example.com',
        role: 'teacher',
        tenant_note: 'New hire starting January',
      });
      expect(result.success).toBe(true);
    });
  });
});
