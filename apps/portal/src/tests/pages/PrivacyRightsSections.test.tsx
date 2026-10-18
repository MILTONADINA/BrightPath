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

vi.mock('@/pages/PrivacyDataSections', () => ({
  Section: (props: any) => <div data-testid="Section">{props.children || 'Section'}</div>,
  BulletList: (props: any) => <div data-testid="BulletList">{props.children || 'BulletList'}</div>
}));

import { PrivacyChildrenSection, PrivacyAfricanComplianceSection, PrivacyRetentionSection, PrivacyYourRightsSection, PrivacyCookiesSection } from '@/pages/PrivacyRightsSections';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrivacyChildrenSection', () => {
  it('renders PrivacyChildrenSection without crashing', () => {
    const { container } = wrap(<PrivacyChildrenSection />);
    expect(container).toBeTruthy();
  });

  it('renders PrivacyAfricanComplianceSection without crashing', () => {
    const { container } = wrap(<PrivacyAfricanComplianceSection />);
    expect(container).toBeTruthy();
  });

  it('renders PrivacyRetentionSection without crashing', () => {
    const { container } = wrap(<PrivacyRetentionSection />);
    expect(container).toBeTruthy();
  });

  it('renders PrivacyYourRightsSection without crashing', () => {
    const { container } = wrap(<PrivacyYourRightsSection />);
    expect(container).toBeTruthy();
  });

  it('renders PrivacyCookiesSection without crashing', () => {
    const { container } = wrap(<PrivacyCookiesSection />);
    expect(container).toBeTruthy();
  });
});
