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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useTerms: () => ({ data: [{ id: 't1', name: 'Term 1' }] }),
}));

vi.mock('@/lib/timetable-generator', () => ({
  generateTimetable: vi.fn().mockResolvedValue({ success: true, assignments: [], conflicts: [], warnings: [], statistics: { totalSlots: 0, assignedSlots: 0, utilizationRate: 0 } }),
  saveTimetableToDatabase: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/timetable/TimetableConfigForm', () => ({
  TimetableConfigForm: () => <div data-testid="config-form" />,
}));

vi.mock('@/components/timetable/TimetableGenerationResults', () => ({
  TimetableGenerationResults: () => <div data-testid="generation-results" />,
}));

import { TimetableGeneratorDialog } from '@/components/timetable/TimetableGeneratorDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('TimetableGeneratorDialog', () => {
  it('renders when open=true', () => {
    wrap(<TimetableGeneratorDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Auto-Generate Timetable')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(<TimetableGeneratorDialog open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByText('Auto-Generate Timetable')).toBeNull();
  });

  it('shows config form', () => {
    wrap(<TimetableGeneratorDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('config-form')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<TimetableGeneratorDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Generate Timetable button initially', () => {
    wrap(<TimetableGeneratorDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Generate Timetable')).toBeTruthy();
  });

  it('shows dialog description', () => {
    wrap(<TimetableGeneratorDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText(/automatically generate/i)).toBeTruthy();
  });
});
