import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const aiSettingsMock = vi.hoisted(() => ({ result: {} as any }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAI', () => ({
  useAISettings: () => aiSettingsMock.result,
  useAIMessageDraft: () => ({ suggestMessage: vi.fn(), isLoading: false, suggestion: null }),
  useAIHomeworkCreator: () => ({ generateHomework: vi.fn(), isLoading: false, homework: null }),
  useAITranslation: () => ({ translate: vi.fn(), isLoading: false, translation: null }),
  SUPPORTED_LANGUAGES: [{ code: 'en', name: 'English' }, { code: 'fr', name: 'French' }, { code: 'sw', name: 'Swahili' }]
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => (
    <div><span>{title}</span>{retry && <button onClick={retry}>Retry</button>}</div>
  ),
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
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, defaultValue }: any) => <div data-testid="tabs" data-default-value={defaultValue}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, disabled }: any) => <button data-testid="tabstrigger" disabled={disabled}>{children}</button>
}));

import AIToolsPage from '@/pages/admin/AIToolsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AIToolsPage', () => {
  beforeEach(() => {
    aiSettingsMock.result = {
      capabilities: { messageSuggestions: true, homeworkGeneration: true, translation: true },
      isAIEnabled: true,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };
  });

  it('with every capability enabled shows AI Status and all three tools Enabled, opening on Message Draft', () => {
    wrap(<AIToolsPage />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'AI Tools');
    expect(screen.getByText('AI Status')).toBeInTheDocument();
    expect(screen.getAllByText('Enabled')).toHaveLength(4);
    expect(screen.queryByText('Disabled')).toBeNull();
    expect(screen.getByRole('button', { name: 'Message Draft' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Homework' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Translate' })).toBeEnabled();
    expect(screen.getByTestId('tabs')).toHaveAttribute('data-default-value', 'message');
  });

  it('renders a retryable unknown state when capability discovery fails', () => {
    const refetch = vi.fn();
    aiSettingsMock.result = {
      capabilities: null,
      isAIEnabled: null,
      isLoading: false,
      error: new Error('settings offline'),
      refetch,
    };

    wrap(<AIToolsPage />);

    expect(screen.getByText('AI tools unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledOnce();
    expect(screen.queryByText('AI Status')).not.toBeInTheDocument();
  });

  it('uses each operation toggle independently in a mixed configuration', () => {
    aiSettingsMock.result = {
      ...aiSettingsMock.result,
      capabilities: { messageSuggestions: false, homeworkGeneration: true, translation: false },
      isAIEnabled: true,
    };

    wrap(<AIToolsPage />);

    expect(screen.getByRole('button', { name: 'Message Draft' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Homework' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Translate' })).toBeDisabled();
    expect(screen.getByTestId('tabs')).toHaveAttribute('data-default-value', 'homework');
  });
});
