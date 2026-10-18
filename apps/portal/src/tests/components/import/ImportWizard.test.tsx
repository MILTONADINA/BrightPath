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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/import/useImportWizard', () => ({
  useImportWizard: (props: any) => <div data-testid="useImportWizard">{props.children || 'useImportWizard'}</div>
}));

vi.mock('@/components/import/UploadStep', () => ({
  UploadStep: (props: any) => <div data-testid="UploadStep">{props.children || 'UploadStep'}</div>
}));

vi.mock('@/components/import/MappingStep', () => ({
  MappingStep: (props: any) => <div data-testid="MappingStep">{props.children || 'MappingStep'}</div>
}));

vi.mock('@/components/import/PreviewStep', () => ({
  PreviewStep: (props: any) => <div data-testid="PreviewStep">{props.children || 'PreviewStep'}</div>
}));

vi.mock('@/components/import/ValidationStep', () => ({
  ValidationStep: (props: any) => <div data-testid="ValidationStep">{props.children || 'ValidationStep'}</div>,
  CompleteStep: (props: any) => <div data-testid="CompleteStep">{props.children || 'CompleteStep'}</div>
}));

import { ImportWizard } from '@/components/import/ImportWizard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ImportWizard', () => {
  it('renders ImportWizard without crashing', () => {
    const { container } = wrap(<ImportWizard title="test" description="test" requiredFields={undefined as any} optionalFields={undefined as any} fieldAliases={undefined as any} />);
    expect(container).toBeTruthy();
  });
});
