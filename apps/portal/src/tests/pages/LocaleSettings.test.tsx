import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useLocale', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const hookReturn = {
    supportedLocales: [{ id: '1', locale_code: 'en', locale_name: 'English' }],
    userPreference: { locale_code: 'en', date_format: 'DD/MM/YYYY', time_format: '24h', timezone: 'Africa/Nairobi' },
    updatePreference: vi.fn(),
    isUpdating: false,
    error: null,
    refetch: vi.fn(),
  };
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && key.startsWith('use') ? () => hookReturn : val;
  }
  return mocked;
});

vi.mock('@/components/accessibility/AccessibilitySettings', () => ({ AccessibilitySettings: () => <div>AccessibilitySettings</div> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...props }: any) => <label {...props}>{children}</label> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  SelectValue: (props: any) => <span {...props} />,
}));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));

import LocaleSettings from '@/pages/LocaleSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LocaleSettings', () => {
  it('shows the settings sections with the saved locale, date, time and timezone preferences selected', () => {
    const { getByRole, getByText, container } = wrap(<LocaleSettings />);
    expect(getByRole('heading', { level: 1, name: 'Language & Regional Settings' })).toBeInTheDocument();
    expect(getByText('English')).toBeInTheDocument();
    expect(getByText('AccessibilitySettings')).toBeInTheDocument();
    const selectValue = (triggerId: string) => container.querySelector(`#${triggerId}`)?.parentElement?.getAttribute('value');
    expect(selectValue('locale')).toBe('en');
    expect(selectValue('date-format')).toBe('DD/MM/YYYY');
    expect(selectValue('time-format')).toBe('24h');
    expect(selectValue('timezone')).toBe('Africa/Nairobi');
  });
});
