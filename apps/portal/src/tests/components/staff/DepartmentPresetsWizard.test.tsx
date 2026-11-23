/**
 * Tests for DepartmentPresetsWizard component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock backend-api
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'user1',
      tenant_id: 'tenant1',
      school_id: 'school1',
    },
  }),
}));

const presetFx = vi.hoisted(() => ({ useDepartmentPresets: vi.fn(), refetch: vi.fn() }));

vi.mock('@/hooks/useDepartmentPresets', () => ({
  useDepartmentPresets: presetFx.useDepartmentPresets,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div data-testid="presets-error">
      <span>{title}</span>
      <button onClick={retry}>Retry presets</button>
    </div>
  ),
}));

const presetRows = [
  {
    id: 'p1',
    name: 'Mathematics',
    code: 'MATH',
    category: 'academic',
    description: 'Math dept',
    tags: ['core', 'STEM'],
  },
  {
    id: 'p2',
    name: 'English',
    code: 'ENG',
    category: 'academic',
    description: 'English dept',
    tags: ['core'],
  },
  {
    id: 'p3',
    name: 'Physics',
    code: 'PHY',
    category: 'academic',
    description: 'Physics dept',
    tags: ['STEM'],
  },
  {
    id: 'p4',
    name: 'Chemistry',
    code: 'CHEM',
    category: 'academic',
    description: 'Chemistry dept',
    tags: [],
  },
  {
    id: 'p5',
    name: 'Biology',
    code: 'BIO',
    category: 'academic',
    description: 'Biology dept',
    tags: [],
  },
  {
    id: 'p6',
    name: 'History',
    code: 'HIST',
    category: 'academic',
    description: 'History dept',
    tags: [],
  },
  {
    id: 'p7',
    name: 'Administration',
    code: 'ADM',
    category: 'administration',
    description: 'Admin dept',
    tags: [],
  },
  {
    id: 'p8',
    name: 'Examinations',
    code: 'EXAM',
    category: 'administration',
    description: 'Exams dept',
    tags: [],
  },
  {
    id: 'p9',
    name: 'Guidance & Counseling',
    code: 'GC',
    category: 'administration',
    description: 'GC dept',
    tags: [],
  },
  {
    id: 'p10',
    name: 'Finance',
    code: 'FIN',
    category: 'administration',
    description: 'Finance dept',
    tags: [],
  },
];

import { DepartmentPresetsWizard } from '@/components/staff/DepartmentPresetsWizard';

describe('DepartmentPresetsWizard', () => {
  let queryClient: QueryClient;

  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    presetFx.useDepartmentPresets.mockReturnValue({
      data: presetRows,
      isLoading: false,
      error: null,
      refetch: presetFx.refetch,
    });
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderWizard = (props = {}) => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(DepartmentPresetsWizard, { ...defaultProps, ...props })
        )
      )
    );
  };

  it('should render dialog title', () => {
    renderWizard();
    expect(screen.getByText('Set Up Your Departments')).toBeInTheDocument();
  });

  it('should render dialog description', () => {
    renderWizard();
    expect(screen.getByText(/pre-selected the most common departments/)).toBeInTheDocument();
  });

  it('should render Academic and Administrative tabs', () => {
    renderWizard();
    expect(screen.getByText(/Academic/)).toBeInTheDocument();
    expect(screen.getByText(/Administrative/)).toBeInTheDocument();
  });

  it('should show correct count of academic presets in tab', () => {
    renderWizard();
    expect(screen.getByText(/Academic \(6\)/)).toBeInTheDocument();
  });

  it('should show correct count of administrative presets in tab', () => {
    renderWizard();
    expect(screen.getByText(/Administrative \(4\)/)).toBeInTheDocument();
  });

  it('should render Recommended, Select All, and Clear All buttons', () => {
    renderWizard();
    expect(screen.getByText('Recommended')).toBeInTheDocument();
    expect(screen.getByText('Select All')).toBeInTheDocument();
    expect(screen.getByText('Clear All')).toBeInTheDocument();
  });

  it('should show selected count', () => {
    renderWizard();
    // Should show some selected count (recommended presets are pre-selected)
    expect(screen.getByText(/\d+ selected/)).toBeInTheDocument();
  });

  it('should render academic presets with names', () => {
    renderWizard();
    expect(screen.getByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('English')).toBeInTheDocument();
  });

  it('should show preset codes', () => {
    renderWizard();
    expect(screen.getByText('Code: MATH')).toBeInTheDocument();
    expect(screen.getByText('Code: ENG')).toBeInTheDocument();
  });

  it('should render the server category choices instead of legacy tags', () => {
    renderWizard();
    expect(screen.getByRole('checkbox', { name: 'Mathematics' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'English' })).toBeChecked();
    expect(screen.queryByText('core')).not.toBeInTheDocument();
    expect(screen.queryByText('STEM')).not.toBeInTheDocument();
  });

  it('should render Cancel and Apply buttons', () => {
    renderWizard();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
    // Apply button text includes the count
    expect(screen.getByText(/Apply \d+ Departments?/)).toBeInTheDocument();
  });

  it('should call onOpenChange when Cancel is clicked', () => {
    renderWizard();
    fireEvent.click(screen.getByText('Cancel'));
    expect(defaultProps.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('should clear selections when Clear All is clicked', () => {
    renderWizard();
    fireEvent.click(screen.getByText('Clear All'));
    expect(screen.getByText('0 selected')).toBeInTheDocument();
  });

  it('should select all presets when Select All is clicked', () => {
    renderWizard();
    fireEvent.click(screen.getByText('Select All'));
    expect(screen.getByText('10 selected')).toBeInTheDocument();
  });

  it('should disable Apply button when nothing is selected', () => {
    renderWizard();
    fireEvent.click(screen.getByText('Clear All'));
    // Find the Apply button - it should now be for 0 items
    const buttons = screen.getAllByRole('button');
    const applyButton = buttons.find((btn) => btn.textContent?.includes('Apply'));
    expect(applyButton).toBeDisabled();
  });

  it('should not render when closed', () => {
    renderWizard({ open: false });
    expect(screen.queryByText('Set Up Your Departments')).not.toBeInTheDocument();
  });

  it('INV-TRUTH-001: renders a preset read error before empty zero-count tabs', () => {
    presetFx.useDepartmentPresets.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('presets unavailable'),
      refetch: presetFx.refetch,
    });
    renderWizard();

    expect(screen.getByTestId('presets-error')).toHaveTextContent(
      'Failed to load department presets'
    );
    expect(screen.queryByText('Academic (0)')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry presets'));
    expect(presetFx.refetch).toHaveBeenCalledTimes(1);
  });

  it('seeds the recommended selection from presets that arrive after loading', () => {
    presetFx.useDepartmentPresets.mockReturnValue({
      data: [],
      isLoading: true,
      error: null,
      refetch: presetFx.refetch,
    });
    const view = renderWizard();
    expect(screen.getByText('Loading department presets...')).toBeTruthy();

    presetFx.useDepartmentPresets.mockReturnValue({
      data: presetRows,
      isLoading: false,
      error: null,
      refetch: presetFx.refetch,
    });
    view.rerender(
      <MuiThemeProvider theme={lightTheme}>
        <QueryClientProvider client={queryClient}>
          <DepartmentPresetsWizard {...defaultProps} />
        </QueryClientProvider>
      </MuiThemeProvider>
    );
    expect(screen.getByText('9 selected')).toBeTruthy();
  });
});
