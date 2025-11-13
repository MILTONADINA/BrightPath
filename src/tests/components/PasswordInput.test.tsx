import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PasswordInput } from '@/components/auth/PasswordInput';

describe('PasswordInput - Security & Memory Management', () => {
  it('should render password input with all security features', () => {
    const onChange = vi.fn();
    render(
      <PasswordInput
        id="test-password-render"
        value=""
        onChange={onChange}
        showStrength={true}
      />
    );

    const input = document.getElementById('test-password-render') as HTMLInputElement;
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('autoComplete', 'new-password');
  });

  it('should show/hide password on toggle', () => {
    const onChange = vi.fn();
    render(
      <PasswordInput
        id="test-password-toggle"
        value="SecurePass123!"
        onChange={onChange}
      />
    );

    const input = document.getElementById('test-password-toggle') as HTMLInputElement;
    const toggleButton = screen.getByRole('button', { name: /show password/i });

    expect(input).toHaveAttribute('type', 'password');
    
    fireEvent.click(toggleButton);
    expect(input).toHaveAttribute('type', 'text');

    fireEvent.click(toggleButton);
    expect(input).toHaveAttribute('type', 'password');
  });

  it('should validate password strength requirements', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <PasswordInput
        id="test-password"
        value=""
        onChange={onChange}
        showStrength={true}
      />
    );

    // Weak password
    rerender(
      <PasswordInput
        id="test-password"
        value="weak"
        onChange={onChange}
        showStrength={true}
      />
    );

    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();

    // Strong password
    rerender(
      <PasswordInput
        id="test-password"
        value="StrongPass123!"
        onChange={onChange}
        showStrength={true}
      />
    );

    expect(screen.getByText(/one uppercase letter/i)).toBeInTheDocument();
    expect(screen.getByText(/one lowercase letter/i)).toBeInTheDocument();
    expect(screen.getByText(/one number/i)).toBeInTheDocument();
    expect(screen.getByText(/one special character/i)).toBeInTheDocument();
  });

  it('should show password match indicator', () => {
    const onChange = vi.fn();
    render(
      <PasswordInput
        id="test-password"
        value="Password123!"
        onChange={onChange}
        matchValue="Password123!"
        showMatchIndicator={true}
      />
    );

    expect(screen.getByText(/passwords match/i)).toBeInTheDocument();
  });

  it('should show password mismatch indicator', () => {
    const onChange = vi.fn();
    render(
      <PasswordInput
        id="test-password"
        value="Password123!"
        onChange={onChange}
        matchValue="DifferentPassword123!"
        showMatchIndicator={true}
      />
    );

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it('should clear password from memory on unmount (security)', async () => {
    const onChange = vi.fn();
    const onClear = vi.fn();

    const { unmount } = render(
      <PasswordInput
        id="test-password"
        value="SecurePass123!"
        onChange={onChange}
        onClear={onClear}
      />
    );

    unmount();

    await waitFor(() => {
      expect(onClear).toHaveBeenCalled();
    });
  });

  it('should handle empty password value', () => {
    const onChange = vi.fn();
    render(
      <PasswordInput
        id="test-password-empty"
        value=""
        onChange={onChange}
      />
    );

    const input = document.getElementById('test-password-empty') as HTMLInputElement;
    expect(input).toHaveValue('');
  });

  it('should call onChange when password is typed', () => {
    const onChange = vi.fn();
    render(
      <PasswordInput
        id="test-password-change"
        value=""
        onChange={onChange}
      />
    );

    const input = document.getElementById('test-password-change') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'NewPassword123!' } });

    expect(onChange).toHaveBeenCalledWith('NewPassword123!');
  });

  it('should show strength indicators only when focused or has value', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <PasswordInput
        id="test-password"
        value=""
        onChange={onChange}
        showStrength={true}
      />
    );

    // Should not show when empty and not focused
    expect(screen.queryByText(/at least 8 characters/i)).not.toBeInTheDocument();

    // Should show when has value
    rerender(
      <PasswordInput
        id="test-password"
        value="test"
        onChange={onChange}
        showStrength={true}
      />
    );

    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
  });

  it('should support custom labels', () => {
    const onChange = vi.fn();
    render(
      <PasswordInput
        id="test-password"
        value=""
        onChange={onChange}
        label="Custom Password Label"
      />
    );

    expect(screen.getByText('Custom Password Label')).toBeInTheDocument();
  });

  it('should support required attribute', () => {
    const onChange = vi.fn();
    render(
      <PasswordInput
        id="test-password-required"
        value=""
        onChange={onChange}
        required={true}
      />
    );

    const input = document.getElementById('test-password-required') as HTMLInputElement;
    expect(input).toBeRequired();
  });
});

