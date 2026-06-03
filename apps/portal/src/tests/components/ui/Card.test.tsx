import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme } from '@/theme/muiTheme';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';

// Wrapper for MUI ThemeProvider
const renderWithTheme = (component: React.ReactElement) => {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      <CssBaseline />
      {component}
    </MuiThemeProvider>
  );
};

describe('Card Component', () => {
  it('should render card with content', () => {
    const { container } = renderWithTheme(
      <Card>
        <CardContent>Test content</CardContent>
      </Card>
    );
    expect(container.textContent).toContain('Test content');
  });

  it('should render card with header', () => {
    const { container } = renderWithTheme(
      <Card>
        <CardHeader>
          <CardTitle>Test Title</CardTitle>
          <CardDescription>Test Description</CardDescription>
        </CardHeader>
      </Card>
    );
    expect(container.textContent).toContain('Test Title');
    expect(container.textContent).toContain('Test Description');
  });

  it('should render card with footer', () => {
    const { container } = renderWithTheme(
      <Card>
        <CardContent>Content</CardContent>
        <CardFooter>Footer content</CardFooter>
      </Card>
    );
    expect(container.textContent).toContain('Footer content');
  });

  it('should render complete card', () => {
    const { container } = renderWithTheme(
      <Card>
        <CardHeader>
          <CardTitle>Title</CardTitle>
          <CardDescription>Description</CardDescription>
        </CardHeader>
        <CardContent>Content</CardContent>
        <CardFooter>Footer</CardFooter>
      </Card>
    );
    expect(container.textContent).toContain('Title');
    expect(container.textContent).toContain('Description');
    expect(container.textContent).toContain('Content');
    expect(container.textContent).toContain('Footer');
  });
});
