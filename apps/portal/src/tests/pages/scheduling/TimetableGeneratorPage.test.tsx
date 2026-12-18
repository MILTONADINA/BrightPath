import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const gen = vi.hoisted(() => ({ generate: vi.fn(), validate: vi.fn() }));

vi.mock('@/hooks/useTimetableGenerator', () => ({
  useGenerateTimetable: () => ({ mutate: gen.generate, isPending: false, isSuccess: false }),
  useValidateTimetable: () => ({ mutate: gen.validate, isPending: false })
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  )
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder }: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input value={value} onChange={onChange} placeholder={placeholder} />
  )
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import TimetableGeneratorPage from '@/pages/scheduling/TimetableGeneratorPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TimetableGeneratorPage', () => {
  beforeEach(() => {
    gen.generate.mockReset();
    gen.validate.mockReset();
  });

  it('keeps generation disabled and validation unavailable until a timetable id is entered', () => {
    const { getByRole, getByText } = wrap(<TimetableGeneratorPage />);
    expect(getByText('Not checked')).toBeInTheDocument();
    expect(getByRole('button', { name: 'Generation unavailable' })).toBeDisabled();
    expect(getByRole('button', { name: 'Validate' })).toBeDisabled();
    expect(gen.generate).not.toHaveBeenCalled();
  });

  it('validates the entered timetable id and lists each reported conflict', () => {
    gen.validate.mockImplementation((_id: string, opts: { onSuccess: (r: { valid: boolean; conflicts: string[] }) => void }) =>
      opts.onSuccess({ valid: false, conflicts: ['Mr Otieno double-booked Mon P1', 'Lab 2 double-booked Tue P3'] }),
    );
    const { getByRole, getByPlaceholderText, getByText } = wrap(<TimetableGeneratorPage />);
    fireEvent.change(getByPlaceholderText('Enter timetable ID'), { target: { value: 'tt-42' } });
    fireEvent.click(getByRole('button', { name: 'Validate' }));

    expect(gen.validate).toHaveBeenCalledWith('tt-42', expect.objectContaining({ onSuccess: expect.any(Function) }));
    expect(getByText('2 conflict(s) detected')).toBeInTheDocument();
    expect(getByText('2 conflicts')).toBeInTheDocument();
    expect(getByText('Mr Otieno double-booked Mon P1')).toBeInTheDocument();
    expect(getByText('Lab 2 double-booked Tue P3')).toBeInTheDocument();
  });

  it('reports a valid timetable', () => {
    gen.validate.mockImplementation((_id: string, opts: { onSuccess: (r: { valid: boolean; conflicts: string[] }) => void }) =>
      opts.onSuccess({ valid: true, conflicts: [] }),
    );
    const { getByRole, getByPlaceholderText, getByText } = wrap(<TimetableGeneratorPage />);
    fireEvent.change(getByPlaceholderText('Enter timetable ID'), { target: { value: 'tt-1' } });
    fireEvent.click(getByRole('button', { name: 'Validate' }));
    expect(getByText('No conflicts found')).toBeInTheDocument();
    expect(getByText('Timetable is valid')).toBeInTheDocument();
  });
});
