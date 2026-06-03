import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', () => ({
  format: vi.fn((date: Date, fmt: string) => '01 Jan 2026')
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button data-testid="button" onClick={onClick} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="selectitem" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect, ...props }: any) => <div data-testid="calendar" {...props} />
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div data-testid="popover">{children}</div>,
  PopoverContent: ({ children, ...props }: any) => <div data-testid="popovercontent" {...props}>{children}</div>,
  PopoverTrigger: ({ children, asChild }: any) => <div data-testid="popovertrigger">{children}</div>
}));

import { CreateExamScheduleDialog } from '@/components/exams/ExamScheduleDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CreateExamScheduleDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(<CreateExamScheduleDialog open={false} onOpenChange={vi.fn()} />);
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(<CreateExamScheduleDialog open={true} onOpenChange={vi.fn()} />);
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders the dialog title', () => {
    const { getByText } = wrap(<CreateExamScheduleDialog open={true} onOpenChange={vi.fn()} />);
    expect(getByText('Schedule Examination')).toBeTruthy();
  });

  it('renders the description', () => {
    const { getByText } = wrap(<CreateExamScheduleDialog open={true} onOpenChange={vi.fn()} />);
    expect(getByText('Create a new exam schedule with automatic conflict detection')).toBeTruthy();
  });

  it('renders Schedule Exam button', () => {
    const { getByText } = wrap(<CreateExamScheduleDialog open={true} onOpenChange={vi.fn()} />);
    expect(getByText('Schedule Exam')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    const { getByText } = wrap(<CreateExamScheduleDialog open={true} onOpenChange={vi.fn()} />);
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('renders date picker trigger', () => {
    const { getByText } = wrap(<CreateExamScheduleDialog open={true} onOpenChange={vi.fn()} />);
    expect(getByText('Pick a date')).toBeTruthy();
  });

  it('renders conflict detection info section', () => {
    const { getByText } = wrap(<CreateExamScheduleDialog open={true} onOpenChange={vi.fn()} />);
    expect(getByText('Auto Conflict Detection:')).toBeTruthy();
  });

  it('renders subject and class select dropdowns', () => {
    const { getAllByTestId } = wrap(<CreateExamScheduleDialog open={true} onOpenChange={vi.fn()} />);
    expect(getAllByTestId('select').length).toBeGreaterThanOrEqual(2);
  });
});
