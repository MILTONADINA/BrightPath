import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme } from '@/theme/muiTheme';
import { PasswordInput } from '@/components/auth/PasswordInput';

// Wrapper for MUI ThemeProvider
const renderWithTheme = (component: React.ReactElement) => {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      <CssBaseline />
      {component}
    </MuiThemeProvider>
  );
};

describe('PasswordInput - Security & Memory Management', () => {
  it('should render password input with all security features', () => {
    const onChange = vi.fn();
    renderWithTheme(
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
    const { container } = renderWithTheme(
      <PasswordInput
        id="test-password-toggle"
        value="SecurePass123!"
        onChange={onChange}
      />
    );

    const input = document.getElementById('test-password-toggle') as HTMLInputElement;
    // Use container to scope the query to this specific component
    const toggleButton = container.querySelector('button[aria-label="Show password"]') as HTMLButtonElement;

    expect(input).toHaveAttribute('type', 'password');
    expect(toggleButton).toBeInTheDocument();

    fireEvent.click(toggleButton);
    expect(input).toHaveAttribute('type', 'text');

    fireEvent.click(toggleButton);
    expect(input).toHaveAttribute('type', 'password');
  });

  it('should validate password strength requirements', () => {
    const onChange = vi.fn();
    const { rerender } = renderWithTheme(
      <PasswordInput
        id="test-password"
        value=""
        onChange={onChange}
        showStrength={true}
      />
    );

    // Weak password
    rerender(
      <MuiThemeProvider theme={lightTheme}>
        <CssBaseline />
        <PasswordInput
          id="test-password"
          value="weak"
          onChange={onChange}
          showStrength={true}
        />
      </MuiThemeProvider>
    );

    // Use getAllByText and check the first one, or use container to scope
    const weakPasswordTexts = screen.getAllByText(/at least 12 characters/i);
    expect(weakPasswordTexts.length).toBeGreaterThan(0);

    // Strong password
    rerender(
      <MuiThemeProvider theme={lightTheme}>
        <CssBaseline />
        <PasswordInput
          id="test-password"
          value="StrongPass123!"
          onChange={onChange}
          showStrength={true}
        />
      </MuiThemeProvider>
    );

    const uppercaseTexts = screen.getAllByText(/one uppercase letter/i);
    const lowercaseTexts = screen.getAllByText(/one lowercase letter/i);
    const numberTexts = screen.getAllByText(/one number/i);
    const specialTexts = screen.getAllByText(/one special character/i);

    expect(uppercaseTexts.length).toBeGreaterThan(0);
    expect(lowercaseTexts.length).toBeGreaterThan(0);
    expect(numberTexts.length).toBeGreaterThan(0);
    expect(specialTexts.length).toBeGreaterThan(0);
  });

  it('should show password match indicator', () => {
    const onChange = vi.fn();
    renderWithTheme(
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
    renderWithTheme(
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

    const { unmount } = renderWithTheme(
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
    renderWithTheme(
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
    renderWithTheme(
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
    const { rerender } = renderWithTheme(
      <PasswordInput
        id="test-password"
        value=""
        onChange={onChange}
        showStrength={true}
      />
    );

    // Should not show when empty and not focused
    expect(screen.queryByText(/at least 12 characters/i)).not.toBeInTheDocument();

    // Should show when has value
    rerender(
      <MuiThemeProvider theme={lightTheme}>
        <CssBaseline />
        <PasswordInput
          id="test-password"
          value="test"
          onChange={onChange}
          showStrength={true}
        />
      </MuiThemeProvider>
    );

    expect(screen.getByText(/at least 12 characters/i)).toBeInTheDocument();
  });

  it('should support custom labels', () => {
    const onChange = vi.fn();
    renderWithTheme(
      <PasswordInput
        id="test-password"
        value=""
        onChange={onChange}
        label="Custom Password Label"
      />
    );

    expect(screen.getByLabelText('Custom Password Label')).toBeInTheDocument();
  });

  it('should support required attribute', () => {
    const onChange = vi.fn();
    renderWithTheme(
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
