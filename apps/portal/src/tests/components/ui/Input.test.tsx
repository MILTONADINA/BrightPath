import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme } from '@/theme/muiTheme';
import { Input } from '@/components/ui/input';

// Wrapper for MUI ThemeProvider
const renderWithTheme = (component: React.ReactElement) => {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      <CssBaseline />
      {component}
    </MuiThemeProvider>
  );
};

describe('Input Component', () => {
  it('should render input field', () => {
    const { container } = renderWithTheme(<Input />);
    const input = container.querySelector('input');
    expect(input).toBeDefined();
  });

  it('should accept placeholder', () => {
    const { container } = renderWithTheme(<Input placeholder="Enter text" />);
    const input = container.querySelector('input');
    expect(input?.placeholder).toBe('Enter text');
  });

  it('should handle value changes', () => {
    const handleChange = vi.fn();
    const { container } = renderWithTheme(<Input onChange={handleChange} />);
    const input = container.querySelector('input');

    expect(input).not.toBeNull();
    fireEvent.change(input!, { target: { value: 'test' } });
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(input!.value).toBe('test');
  });

  it('should be disabled when disabled prop is true', () => {
    const { container } = renderWithTheme(<Input disabled />);
    const input = container.querySelector('input');
    expect(input?.disabled).toBe(true);
  });

  it('should accept type prop', () => {
    const { container } = renderWithTheme(<Input type="email" />);
    const input = container.querySelector('input');
    expect(input?.type).toBe('email');
  });

  it('should render with default value', () => {
    const { container } = renderWithTheme(<Input defaultValue="default text" />);
    const input = container.querySelector('input');
    expect(input?.value).toBe('default text');
  });
});
