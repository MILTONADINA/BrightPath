import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const promoteMutation = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  reset: vi.fn(),
}));

vi.mock('@/hooks/useBulkOperations', async () => {
  const ReactActual = await vi.importActual<typeof import('react')>('react');
  return {
    useBulkPromoteStudents: () => {
      const [data, setData] = ReactActual.useState<any>();
      return {
        mutateAsync: async (...args: unknown[]) => {
          const result = await promoteMutation.mutateAsync(...args);
          setData(result);
          return result;
        },
        data,
        reset: promoteMutation.reset,
        isPending: false,
      };
    },
  };
});

const academic = vi.hoisted(() => ({ years: [] as any[] }));
vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: academic.years }),
  useClassSections: () => ({
    data: [
      { id: 'sec1', name: 'Form 1A', grade_level_id: 'gl1' },
      { id: 'sec2', name: 'Form 2B', grade_level_id: 'gl2' },
    ],
  }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', async () => {
  const ReactActual = await vi.importActual<typeof import('react')>('react');
  const SelectContext = ReactActual.createContext<((value: string) => void) | undefined>(undefined);
  return {
    Select: ({ children, value, onValueChange }: any) => (
      <SelectContext.Provider value={onValueChange}>
        <div data-value={value} data-testid="select">{children}</div>
      </SelectContext.Provider>
    ),
    SelectTrigger: ({ children }: any) => <div>{children}</div>,
    SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
    SelectContent: ({ children }: any) => <div>{children}</div>,
    SelectItem: ({ children, value }: any) => {
      const onValueChange = ReactActual.useContext(SelectContext);
      return <button type="button" data-value={value} onClick={() => onValueChange?.(value)}>{children}</button>;
    },
  };
});

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div role="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

import { PromoteStudentsDialog } from '@/components/students/PromoteStudentsDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockCurrentClassSection = { id: 'sec1', name: 'Form 1A' } as any;
const mockEnrollments = [
  { id: 'e1', student_id: 's1', class_section_id: 'sec1' },
  { id: 'e2', student_id: 's2', class_section_id: 'sec1' },
];

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  enrollments: mockEnrollments,
  currentClassSection: mockCurrentClassSection,
};

describe('PromoteStudentsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    promoteMutation.mutateAsync.mockResolvedValue({ success: 0, failed: 0, outcomes: [] });
    academic.years = [
      { id: 'yr1', name: '2024/2025', is_current: true, start_date: '2024-01-01' },
      { id: 'yr2', name: '2025/2026', is_current: false, start_date: '2025-01-01' },
    ];
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('renders dialog when open=true', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders Promote Students title', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getByText('Promote Students')).toBeTruthy();
  });

  it('shows enrollment count in description', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getByText(/2 students/)).toBeTruthy();
  });

  it('shows current class section name in description', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getAllByText(/Form 1A/).length).toBeGreaterThan(0);
  });

  it('renders alert with warning info', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('shows New Academic Year label', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getByText('New Academic Year *')).toBeTruthy();
  });

  it('shows New Class label', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getByText('New Class')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders promote button with correct count', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getByText('Promote 2 Students')).toBeTruthy();
  });

  it('shows academic year options', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    // Text may be split across elements: "2024/2025 " + "(Current)"
    expect(screen.getByText(/2024\/2025/)).toBeTruthy();
  });

  it('shows class section options excluding current section', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(screen.getByText('Form 2B')).toBeTruthy();
  });

  it('renders students to promote badge', () => {
    wrap(<PromoteStudentsDialog {...defaultProps} />);
    const badges = screen.getAllByText('2');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('R121-35 / INV-TIME-001: labels the first day after the tenant day as next year', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T21:30:00.000Z')); // Aug 22 in Nairobi
    academic.years = [
      { id: 'yr1', name: 'Current', is_current: true, start_date: '2026-01-01' },
      { id: 'yr2', name: 'Starts Today', is_current: false, start_date: '2026-08-22T00:00:00.000Z' },
      { id: 'yr3', name: 'Starts Tomorrow', is_current: false, start_date: '2026-08-23T00:00:00.000Z' },
    ];

    const { container } = wrap(<PromoteStudentsDialog {...defaultProps} />);
    expect(container.querySelector('[data-value="yr2"]')?.textContent).not.toContain('(Next Year)');
    expect(container.querySelector('[data-value="yr3"]')?.textContent).toContain('(Next Year)');
  });

  it('keeps the failed enrollment selected and the dialog open after partial promotion', async () => {
    promoteMutation.mutateAsync.mockResolvedValueOnce({
      success: 1,
      failed: 1,
      outcomes: [
        { requestedId: 'e1', status: 'succeeded' },
        { requestedId: 'e2', status: 'failed', reason: 'Capacity reached' },
      ],
    });
    const onOpenChange = vi.fn();
    const { container } = wrap(
      <PromoteStudentsDialog {...defaultProps} onOpenChange={onOpenChange} />,
    );

    fireEvent.click(container.querySelector('[data-value="yr2"]')!);
    fireEvent.click(container.querySelector('[data-value="sec2"]')!);
    fireEvent.click(screen.getByText('Promote 2 Students'));

    await waitFor(() => expect(screen.getByText('Partial completion')).toBeTruthy());
    expect(screen.getByText(/e2: Capacity reached/)).toBeTruthy();
    expect(screen.getByText('Promote 1 Students')).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
