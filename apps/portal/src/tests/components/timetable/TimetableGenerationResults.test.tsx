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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/timetable-generator', () => ({}));

vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span>check</span> }));
vi.mock('@mui/icons-material/Error', () => ({ default: () => <span>err</span> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span>warn</span> }));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: any) => <div role="alert" data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div data-testid="scroll-area">{children}</div>,
}));

import { TimetableGenerationResults } from '@/components/timetable/TimetableGenerationResults';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const successResult = {
  success: true,
  assignments: Array.from({ length: 10 }, (_, i) => ({ id: `a${i}` })),
  conflicts: [],
  warnings: [],
  statistics: {
    totalSlots: 25,
    assignedSlots: 20,
    utilizationRate: 80,
  },
} as any;

const failResult = {
  success: false,
  assignments: [],
  conflicts: ['Teacher conflict: Math teacher at 08:00', 'Room conflict: Room 101'],
  warnings: ['Unassigned: Science period 3'],
  statistics: {
    totalSlots: 25,
    assignedSlots: 15,
    utilizationRate: 60,
  },
} as any;

describe('TimetableGenerationResults', () => {
  it('renders without crashing', () => {
    wrap(<TimetableGenerationResults result={successResult} />);
    expect(screen.getByText('Generation Results')).toBeTruthy();
  });

  it('shows success alert when result.success is true', () => {
    wrap(<TimetableGenerationResults result={successResult} />);
    expect(screen.getByText(/Successfully generated/i)).toBeTruthy();
  });

  it('shows error alert when result.success is false', () => {
    wrap(<TimetableGenerationResults result={failResult} />);
    expect(screen.getByText(/Generation completed with/i)).toBeTruthy();
  });

  it('shows statistics badges', () => {
    wrap(<TimetableGenerationResults result={successResult} />);
    expect(screen.getAllByText(/Total Slots: 25/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Assigned: 20/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Utilization: 80\.0%/).length).toBeGreaterThan(0);
  });

  it('shows conflicts list when conflicts exist', () => {
    wrap(<TimetableGenerationResults result={failResult} />);
    expect(screen.getByText('Teacher conflict: Math teacher at 08:00')).toBeTruthy();
  });

  it('shows warnings list when warnings exist', () => {
    wrap(<TimetableGenerationResults result={failResult} />);
    expect(screen.getByText('Unassigned: Science period 3')).toBeTruthy();
  });

  it('does not show conflicts section when empty', () => {
    wrap(<TimetableGenerationResults result={successResult} />);
    expect(screen.queryByText('Conflicts:')).toBeNull();
  });

  it('does not show warnings section when empty', () => {
    wrap(<TimetableGenerationResults result={successResult} />);
    expect(screen.queryByText('Warnings:')).toBeNull();
  });

  it('shows assignment count in success message', () => {
    wrap(<TimetableGenerationResults result={successResult} />);
    expect(screen.getByText(/10 assignments/i)).toBeTruthy();
  });
});
