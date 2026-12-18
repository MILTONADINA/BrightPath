import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ ...props }: any) => <input type="checkbox" data-testid="switch" {...props} />
}));

import { LanguagesTabContent } from '@/pages/platform/LanguagesTabContent';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleLanguages = [
  { code: 'en', name: 'English', native_name: 'English', is_enabled: true, completion_percent: 100 },
  { code: 'sw', name: 'Swahili', native_name: 'Kiswahili', is_enabled: true, completion_percent: 85 },
  { code: 'fr', name: 'French', native_name: 'Français', is_enabled: false, completion_percent: 70 },
];

describe('LanguagesTabContent', () => {
  // INV-TRUTH-003: the `languages` settings key has no reader in the monorepo,
  // so the card must not claim the toggle controls what the platform offers.
  it('states that the enabled toggle is a recorded preference only', () => {
    const { container } = wrap(
      <LanguagesTabContent
        languages={sampleLanguages}
        defaultLanguage="en"
        onDefaultLanguageChange={vi.fn()}
        onToggleLanguage={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(container.textContent).toMatch(/recorded preference only/i);
    expect(container.textContent).not.toContain('Enable the languages this platform offers');
  });

  it('lists every language with its native name, badges only the default and locks its switch', () => {
    const onSave = vi.fn();
    wrap(
      <LanguagesTabContent
        languages={sampleLanguages}
        defaultLanguage="en"
        onDefaultLanguageChange={vi.fn()}
        onToggleLanguage={vi.fn()}
        onSave={onSave}
        isSaving={false}
      />
    );
    expect(screen.getByText('Supported Languages')).toBeInTheDocument();
    expect(screen.getByText('Kiswahili')).toBeInTheDocument();
    expect(screen.getByText('Français')).toBeInTheDocument();
    expect(screen.getAllByText('Default')).toHaveLength(1);
    const switches = screen.getAllByTestId('switch');
    expect(switches).toHaveLength(3);
    expect(switches[0]).toBeDisabled();
    expect(switches[1]).not.toBeDisabled();
    // Only enabled languages are offered as the default.
    const options = screen.getAllByRole('option').map((o) => o.getAttribute('value'));
    expect(options).toEqual(['en', 'sw']);
    expect(screen.getByRole('combobox')).toHaveValue('en');
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('renders no language rows, options or default badge for an empty list', () => {
    wrap(
      <LanguagesTabContent
        languages={[]}
        defaultLanguage="en"
        onDefaultLanguageChange={vi.fn()}
        onToggleLanguage={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.queryByTestId('switch')).not.toBeInTheDocument();
    expect(screen.queryByText('Default')).not.toBeInTheDocument();
    // Header row only.
    expect(screen.getAllByTestId('tablerow')).toHaveLength(1);
  });

  it('disables Save and shows a spinner while saving, and badges the chosen default', () => {
    wrap(
      <LanguagesTabContent
        languages={sampleLanguages}
        defaultLanguage="sw"
        onDefaultLanguageChange={vi.fn()}
        onToggleLanguage={vi.fn()}
        onSave={vi.fn()}
        isSaving={true}
      />
    );
    expect(screen.getByRole('button', { name: /save changes/i })).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('sw');
    const switches = screen.getAllByTestId('switch');
    expect(switches[1]).toBeDisabled();
    expect(switches[0]).not.toBeDisabled();
  });
});
