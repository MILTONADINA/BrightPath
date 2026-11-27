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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, disabled, id, ...props }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={!!checked}
      disabled={!!disabled}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: (props: any) => <hr {...props} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

vi.mock('date-fns', () => ({
  format: vi.fn().mockReturnValue('January 1, 2025'),
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { ConsentToggles } from '@/components/privacy/ConsentToggles';
import type { Consent } from '@/lib/api/consent';

const mockConsents: Consent[] = [
  { id: 'c1', consent_type: 'marketing', granted: true, granted_at: '2025-01-01T00:00:00Z', legal_basis: 'consent', version: 1 },
  { id: 'c2', consent_type: 'analytics', granted: false, granted_at: '', legal_basis: 'consent', version: 1 },
];

const defaultProps = {
  consents: mockConsents,
  getConsentValue: (type: string) => type === 'marketing',
  updateConsent: vi.fn(),
  requestDataExport: vi.fn(),
  dataExportRequested: false,
  onErasureClick: vi.fn(),
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ConsentToggles', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ConsentToggles {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders Data Processing Consent title', () => {
    wrap(<ConsentToggles {...defaultProps} />);
    expect(screen.getByText('Data Processing Consent')).toBeTruthy();
  });

  it('renders Required Consents section', () => {
    wrap(<ConsentToggles {...defaultProps} />);
    expect(screen.getByText('Required Consents')).toBeTruthy();
  });

  it('renders Optional Consents section', () => {
    wrap(<ConsentToggles {...defaultProps} />);
    expect(screen.getByText('Optional Consents')).toBeTruthy();
  });

  it('renders Your Data Rights section', () => {
    wrap(<ConsentToggles {...defaultProps} />);
    expect(screen.getByText('Your Data Rights')).toBeTruthy();
  });

  it('renders Download My Data button', () => {
    wrap(<ConsentToggles {...defaultProps} />);
    expect(screen.getByText('Download My Data')).toBeTruthy();
  });

  it('shows Export Requested when dataExportRequested is true', () => {
    wrap(<ConsentToggles {...defaultProps} dataExportRequested={true} />);
    expect(screen.getByText('Export Requested')).toBeTruthy();
  });

  it('renders Request Data Deletion button', () => {
    wrap(<ConsentToggles {...defaultProps} />);
    expect(screen.getByText('Request Data Deletion')).toBeTruthy();
  });

  it('calls onErasureClick when deletion button clicked', () => {
    const onErasureClick = vi.fn();
    wrap(<ConsentToggles {...defaultProps} onErasureClick={onErasureClick} />);
    fireEvent.click(screen.getByText('Request Data Deletion'));
    expect(onErasureClick).toHaveBeenCalled();
  });

  it('calls requestDataExport when download button clicked', () => {
    const requestDataExport = vi.fn();
    wrap(<ConsentToggles {...defaultProps} requestDataExport={requestDataExport} />);
    fireEvent.click(screen.getByText('Download My Data'));
    expect(requestDataExport).toHaveBeenCalled();
  });

  it('renders marketing consent switch', () => {
    wrap(<ConsentToggles {...defaultProps} />);
    expect(screen.getByText('Marketing Communications')).toBeTruthy();
  });

  it('renders analytics consent switch', () => {
    wrap(<ConsentToggles {...defaultProps} />);
    expect(screen.getByText('Analytics & Performance')).toBeTruthy();
  });

  it('renders third party sharing switch', () => {
    wrap(<ConsentToggles {...defaultProps} />);
    expect(screen.getByText('Third-Party Sharing')).toBeTruthy();
  });
});
