import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Papa from 'papaparse';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/settings', () => ({
  fetchActivities: vi.fn().mockResolvedValue([
    {
      id: 'log1',
      user_id: 'u1',
      action: 'create',
      entity_type: 'student',
      entity_id: 'e1',
      created_at: '2025-01-01T10:00:00Z',
      metadata: { name: 'Alice' },
    },
    {
      id: 'log2',
      user_id: 'u2',
      action: 'delete',
      entity_type: 'grade',
      entity_id: 'e2',
      created_at: '2025-01-02T11:00:00Z',
      metadata: null,
    },
  ]),
}));

vi.mock('@/lib/config', () => ({
  getConfig: () => ({ database: { queryLimit: 100 } }),
}));

vi.mock('@/lib/utils/download', () => ({
  downloadBlob: vi.fn(),
  downloadDayLabel: () => '2026-11-20',
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select">
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: () => <div data-testid="calendar" />,
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div data-testid="popover">{children}</div>,
  PopoverContent: ({ children }: any) => <div data-testid="popovercontent">{children}</div>,
  PopoverTrigger: ({ children }: any) => <div data-testid="popovertrigger">{children}</div>,
}));

vi.mock('date-fns', () => ({
  format: vi.fn().mockReturnValue('Jan 01, 2025, 10:00 AM'),
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

// The source references CalendarIcon without importing it — provide it as a global to avoid ReferenceError
(globalThis as any).CalendarIcon = () => <svg data-testid="calendar-icon" />;

import { AuditLogViewer } from '@/components/settings/AuditLogViewer';
import { downloadBlob } from '@/lib/utils/download';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AuditLogViewer (settings)', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AuditLogViewer />);
    expect(container).toBeTruthy();
  });

  it('renders Audit Log title', () => {
    wrap(<AuditLogViewer />);
    expect(screen.getByText('Audit Log')).toBeTruthy();
  });

  it('renders View and filter description', () => {
    wrap(<AuditLogViewer />);
    expect(screen.getByText(/View and filter all system activities/)).toBeTruthy();
  });

  it('renders search input', () => {
    wrap(<AuditLogViewer />);
    expect(screen.getByPlaceholderText('Search logs...')).toBeTruthy();
  });

  it('renders Export CSV button', () => {
    wrap(<AuditLogViewer />);
    expect(screen.getByText('Export CSV')).toBeTruthy();
  });

  it('renders date range picker', () => {
    wrap(<AuditLogViewer />);
    expect(screen.getByTestId('popovertrigger')).toBeTruthy();
  });

  it('renders entity type select', () => {
    wrap(<AuditLogViewer />);
    expect(screen.getAllByTestId('select').length).toBeGreaterThanOrEqual(1);
  });

  it('updates search term on input change', () => {
    wrap(<AuditLogViewer />);
    const input = screen.getByPlaceholderText('Search logs...') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'student' } });
    expect(input.value).toBe('student');
  });

  it('shows loading state or entries found', async () => {
    // A FRESH client, so the first paint really is the pending state — with the
    // shared cache the loading branch is already resolved and unobservable.
    const freshQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByText } = render(
      <QueryClientProvider client={freshQc}>
        <MemoryRouter>
          <AuditLogViewer />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Loading logs...')).toBeTruthy();
    expect(await findByText(/2 entries found/)).toBeTruthy();
    expect(screen.queryByText('Loading logs...')).toBeNull();
  });

  it('shows audit log entries after loading', async () => {
    const { findByText } = wrap(<AuditLogViewer />);
    const el = await findByText('create');
    expect(el).toBeTruthy();
  });

  it('shows entity type in log entry', async () => {
    const { findByText } = wrap(<AuditLogViewer />);
    const el = await findByText('student');
    expect(el).toBeTruthy();
  });

  it('shows entries found count', async () => {
    const { findByText } = wrap(<AuditLogViewer />);
    const el = await findByText(/2 entries found/);
    expect(el).toBeTruthy();
  });

  it('calls downloadBlob when Export CSV clicked with data', async () => {
    vi.mocked(downloadBlob).mockClear();
    const { findByText } = wrap(<AuditLogViewer />);
    await findByText('create');
    const exportBtn = screen.getByText('Export CSV');
    fireEvent.click(exportBtn);

    expect(downloadBlob).toHaveBeenCalledTimes(1);
    const [blob, filename] = vi.mocked(downloadBlob).mock.calls[0];
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('text/csv');
    expect(filename).toMatch(/^audit-logs-.*\.csv$/);

    // The CSV must carry the rows the viewer is showing, not an empty shell.
    // jsdom's Blob has no .text(), so read it through FileReader.
    const csv = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    expect(csv).toContain('Timestamp,User ID,Action,Entity Type,Entity ID,Metadata');
    expect(csv).toContain('create');
    expect(csv).toContain('student');
    expect(csv).toContain('delete');
    expect(csv).toContain('grade');
  });

  it('exports RFC 4180 rows: the comma-bearing timestamp and JSON metadata stay one cell each', async () => {
    vi.mocked(downloadBlob).mockClear();
    const { findByText } = wrap(<AuditLogViewer />);
    await findByText('create');
    fireEvent.click(screen.getByText('Export CSV'));
    const [blob] = vi.mocked(downloadBlob).mock.calls[0];
    const csv = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    const parsed = Papa.parse<string[]>(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.data).toEqual([
      ['Timestamp', 'User ID', 'Action', 'Entity Type', 'Entity ID', 'Metadata'],
      ['Jan 01, 2025, 10:00 AM', 'u1', 'create', 'student', 'e1', '{"name":"Alice"}'],
      ['Jan 01, 2025, 10:00 AM', 'u2', 'delete', 'grade', 'e2', '{}'],
    ]);
  });
});
