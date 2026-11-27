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

vi.mock('date-fns', () => ({
  format: (_date: any, fmt: string) => `formatted-${fmt}`,
}));

vi.mock('@mui/icons-material/CalendarToday', () => ({ default: () => <span>Cal</span> }));

vi.mock('@/components/ui/form', () => ({
  FormField: ({ render: renderFn, name }: any) => {
    const isBool = ['require_text_entry', 'require_file_upload', 'allow_late_submission', 'allow_resubmission'].includes(name);
    return renderFn({ field: { value: isBool ? false : '', onChange: vi.fn(), onBlur: vi.fn(), ref: vi.fn(), name } });
  },
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormMessage: () => null,
  FormDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange }: any) => (
    <input type="checkbox" checked={checked} onChange={(e) => onCheckedChange(e.target.checked)} />
  ),
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: () => <div data-testid="calendar" />,
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div>{children}</div>,
  PopoverTrigger: ({ children }: any) => <div>{children}</div>,
  PopoverContent: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));

import { AssignmentSettings } from '@/components/teacher/assignments/AssignmentSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

function makeForm(watchValue: any = false): any {
  return {
    control: {},
    watch: vi.fn().mockReturnValue(watchValue),
    setValue: vi.fn(),
  };
}

describe('AssignmentSettings', () => {
  it('renders without crashing', () => {
    wrap(<AssignmentSettings form={makeForm()} />);
    expect(screen.getAllByTestId('card').length).toBeGreaterThan(0);
  });

  it('shows Schedule & Points card title', () => {
    wrap(<AssignmentSettings form={makeForm()} />);
    expect(screen.getByText('Schedule & Points')).toBeTruthy();
  });

  it('shows Submission Settings card title', () => {
    wrap(<AssignmentSettings form={makeForm()} />);
    expect(screen.getByText('Submission Settings')).toBeTruthy();
  });

  it('shows Due Date label', () => {
    wrap(<AssignmentSettings form={makeForm()} />);
    expect(screen.getByText('Due Date *')).toBeTruthy();
  });

  it('shows Total Points label', () => {
    wrap(<AssignmentSettings form={makeForm()} />);
    expect(screen.getByText('Total Points')).toBeTruthy();
  });

  it('shows Passing Points label', () => {
    wrap(<AssignmentSettings form={makeForm()} />);
    expect(screen.getByText('Passing')).toBeTruthy();
  });

  it('shows Require text entry label', () => {
    wrap(<AssignmentSettings form={makeForm()} />);
    expect(screen.getByText('Require text entry')).toBeTruthy();
  });

  it('shows Allow resubmission label', () => {
    wrap(<AssignmentSettings form={makeForm()} />);
    expect(screen.getByText('Allow resubmission')).toBeTruthy();
  });

  it('shows late penalty fields when allow_late_submission is true', () => {
    const form = makeForm(true);
    wrap(<AssignmentSettings form={form} />);
    expect(screen.getByText('Late penalty %')).toBeTruthy();
    expect(screen.getByText('Max late days')).toBeTruthy();
  });
});
