import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, min, max }: any) => (
    <input id={id} value={value} onChange={onChange} type={type} min={min} max={max} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange }: any) => (
    <input id={id} type="checkbox" checked={checked} onChange={(e) => onCheckedChange(e.target.checked)} />
  ),
}));

import { TimetableConfigForm } from '@/components/timetable/TimetableConfigForm';
import type { TimetableConfig } from '@/components/timetable/TimetableConfigForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultConfig: TimetableConfig = {
  termId: '',
  startTime: '08:00',
  endTime: '15:30',
  periodDuration: 45,
  lunchStart: '12:00',
  lunchDuration: 45,
  breakStart: '10:30',
  breakDuration: 15,
  daysOfWeek: [1, 2, 3, 4, 5],
};

describe('TimetableConfigForm', () => {
  it('renders without crashing', () => {
    wrap(<TimetableConfigForm config={defaultConfig} setConfig={vi.fn()} />);
    expect(screen.getByText('Basic Settings')).toBeTruthy();
  });

  it('shows School Day Schedule heading', () => {
    wrap(<TimetableConfigForm config={defaultConfig} setConfig={vi.fn()} />);
    expect(screen.getByText('School Day Schedule')).toBeTruthy();
  });

  it('shows School Days heading', () => {
    wrap(<TimetableConfigForm config={defaultConfig} setConfig={vi.fn()} />);
    expect(screen.getByText('School Days')).toBeTruthy();
  });

  it('shows Monday checkbox', () => {
    wrap(<TimetableConfigForm config={defaultConfig} setConfig={vi.fn()} />);
    expect(screen.getByText('Monday')).toBeTruthy();
  });

  it('shows Friday checkbox', () => {
    wrap(<TimetableConfigForm config={defaultConfig} setConfig={vi.fn()} />);
    expect(screen.getByText('Friday')).toBeTruthy();
  });

  it('shows term selection label', () => {
    wrap(<TimetableConfigForm config={defaultConfig} setConfig={vi.fn()} />);
    expect(screen.getByText('Academic Term *')).toBeTruthy();
  });

  it('shows period duration label', () => {
    wrap(<TimetableConfigForm config={defaultConfig} setConfig={vi.fn()} />);
    expect(screen.getByText('Period Duration (minutes)')).toBeTruthy();
  });

  it('shows term options when terms provided', () => {
    const terms = [{ id: 't1', name: 'Term 1' }];
    wrap(<TimetableConfigForm config={defaultConfig} setConfig={vi.fn()} terms={terms} />);
    expect(screen.getByText('Term 1')).toBeTruthy();
  });

  it('calls setConfig when day checkbox toggled off', () => {
    const setConfig = vi.fn();
    wrap(<TimetableConfigForm config={defaultConfig} setConfig={setConfig} />);
    const mondayCheck = screen.getByLabelText('Monday') as HTMLInputElement;
    fireEvent.click(mondayCheck);
    expect(setConfig).toHaveBeenCalled();
  });
});
