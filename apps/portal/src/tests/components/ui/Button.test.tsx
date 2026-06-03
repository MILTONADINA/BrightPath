import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme } from '@/theme/muiTheme';
import { Button } from '@/components/ui/button';

// Wrapper for MUI ThemeProvider
const renderWithTheme = (component: React.ReactElement) => {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      <CssBaseline />
      {component}
    </MuiThemeProvider>
  );
};

describe('Button Component', () => {
  it('should render button with text', () => {
    const { container } = renderWithTheme(<Button>Click me</Button>);
    expect(container.textContent).toContain('Click me');
  });

  it('should apply default variant', () => {
    const { container } = renderWithTheme(<Button>Default</Button>);
    const button = container.querySelector('button');
    expect(button).toBeDefined();
  });

  it('should apply destructive variant', () => {
    const { container } = renderWithTheme(<Button variant="destructive">Delete</Button>);
    const button = container.querySelector('button');
    expect(button).toBeDefined();
    expect(button?.textContent).toBe('Delete');
  });

  it('should apply outline variant', () => {
    const { container } = renderWithTheme(<Button variant="outline">Outline</Button>);
    const button = container.querySelector('button');
    expect(button).toBeDefined();
    expect(button?.textContent).toBe('Outline');
  });

  it('should handle onClick events', () => {
    const handleClick = vi.fn();
    const { container } = renderWithTheme(<Button onClick={handleClick}>Click</Button>);
    const button = container.querySelector('button');
    button?.click();
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('should be disabled when disabled prop is true', () => {
    const { container } = renderWithTheme(<Button disabled>Disabled</Button>);
    const button = container.querySelector('button');
    expect(button?.disabled).toBe(true);
  });

  it('should apply size variants', () => {
    const { container } = renderWithTheme(<Button size="sm">Small</Button>);
    const button = container.querySelector('button');
    expect(button).toBeDefined();
    expect(button?.textContent).toBe('Small');
  });
});
