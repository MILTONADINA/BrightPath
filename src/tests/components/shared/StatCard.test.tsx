import { describe, it, expect } from 'vitest';
import PeopleIcon from "@mui/icons-material/People";
import { render } from '@testing-library/react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme } from '@/theme/muiTheme';
import { StatCard } from '@/components/shared/StatCard';

// Wrapper for MUI ThemeProvider
const renderWithTheme = (component: React.ReactElement) => {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      <CssBaseline />
      {component}
    </MuiThemeProvider>
  );
};

describe('StatCard Component', () => {
  it('should render stat card with title and value', () => {
    const { container } = renderWithTheme(
      <StatCard title="Total Students" value="150" icon={PeopleIcon} />
    );
    expect(container.textContent).toContain('Total Students');
    expect(container.textContent).toContain('150');
  });

  it('should render stat card with icon', () => {
    const { container } = renderWithTheme(
      <StatCard
        title="Total Students"
        value="150"
        icon={PeopleIcon}
      />
    );
    expect(container.querySelector('svg')).toBeDefined();
  });

  it('should render stat card with trend', () => {
    const { container } = renderWithTheme(
      <StatCard
        title="Total Students"
        value="150"
        icon={PeopleIcon}
        trend={{ value: 12, isPositive: true }}
      />
    );
    expect(container.textContent).toContain('12');
  });

  it('should render stat card with description', () => {
    const { container } = renderWithTheme(
      <StatCard
        title="Total Students"
        value="150"
        icon={PeopleIcon}
        description="Active students this term"
      />
    );
    expect(container.textContent).toContain('Active students this term');
  });

  it('should show positive trend indicator', () => {
    const { container } = renderWithTheme(
      <StatCard
        title="Total Students"
        value="150"
        icon={PeopleIcon}
        trend={{ value: 12, isPositive: true }}
      />
    );
    expect(container.textContent).toContain('↑');
  });

  it('should show negative trend indicator', () => {
    const { container } = renderWithTheme(
      <StatCard
        title="Total Students"
        value="150"
        icon={PeopleIcon}
        trend={{ value: 5, isPositive: false }}
      />
    );
    expect(container.textContent).toContain('↓');
  });
});
