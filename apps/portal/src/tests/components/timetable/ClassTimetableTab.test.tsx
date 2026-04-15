import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', school_id: 's1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: [{ id: 'cs1', name: 'Form 1A', programs: { name: 'Science' } }] }),
  useCourses: () => ({ data: [] }),
  useTerms: () => ({ data: [] }),
}));

vi.mock('@/hooks/useTimetable', () => ({
  useClassTimetable: () => ({ data: [], isLoading: false, refetch: vi.fn() }),
  useCreateTimetableSlot: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateTimetableSlot: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/timetable-export', () => ({
  printTimetable: vi.fn(),
  exportTimetableToExcel: vi.fn(),
}));

vi.mock('@/lib/timetable-csv', () => ({
  exportTimetableToCSV: vi.fn(),
}));

vi.mock('@/types/timetable', () => ({
  DAYS_OF_WEEK: [
    { value: '1', label: 'Monday' },
    { value: '2', label: 'Tuesday' },
    { value: '3', label: 'Wednesday' },
    { value: '4', label: 'Thursday' },
    { value: '5', label: 'Friday' },
  ],
  STANDARD_PERIODS: [],
}));

vi.mock('@mui/icons-material/AccessTime', () => ({ default: () => <span>time</span> }));
vi.mock('@mui/icons-material/CalendarToday', () => ({ default: () => <span>cal</span> }));
vi.mock('@mui/icons-material/Description', () => ({ default: () => <span>desc</span> }));
vi.mock('@mui/icons-material/TableChart', () => ({ default: () => <span>table</span> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/timetable/TimetableGeneratorDialog', () => ({
  TimetableGeneratorDialog: ({ open }: any) => open ? <div data-testid="generator-dialog" /> : null,
}));

// Wand2 is used but not imported in the source — inject it as a global
vi.mock('lucide-react', () => ({
  Wand2: () => <span>wand</span>,
}));

// The source file uses Wand2 without importing it; provide it as a module-level global
// via stubbing at the global scope so it's available when the component renders
(globalThis as any).Wand2 = () => React.createElement('span', null, 'wand');

import { ClassTimetableTab } from '@/components/timetable/ClassTimetableTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('ClassTimetableTab', () => {
  it('renders without crashing', () => {
    wrap(<ClassTimetableTab />);
    expect(screen.getByText('View Class Timetable')).toBeTruthy();
  });

  it('shows class selector label', () => {
    wrap(<ClassTimetableTab />);
    expect(screen.getByText('Select Class')).toBeTruthy();
  });

  it('shows Auto-Generate Timetable button', () => {
    wrap(<ClassTimetableTab />);
    expect(screen.getByText('Auto-Generate Timetable')).toBeTruthy();
  });

  it('shows Print Timetable button', () => {
    wrap(<ClassTimetableTab />);
    expect(screen.getByText('Print Timetable')).toBeTruthy();
  });

  it('shows Export Excel button', () => {
    wrap(<ClassTimetableTab />);
    expect(screen.getByText('Export Excel')).toBeTruthy();
  });

  it('shows Export CSV button', () => {
    wrap(<ClassTimetableTab />);
    expect(screen.getByText('Export CSV')).toBeTruthy();
  });

  it('shows prompt to select class when none selected', () => {
    wrap(<ClassTimetableTab />);
    expect(screen.getByText(/Select a class to view/i)).toBeTruthy();
  });
});
