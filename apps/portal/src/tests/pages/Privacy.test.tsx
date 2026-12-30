import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }), Link: ({ children, to, ...props }: any) => <a href={to} {...props}>{children}</a> };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/pages/PrivacyDataSections', () => ({
  Section: ({ children }: any) => <div>{children}</div>,
  PrivacyDataCollectionSection: () => <div>PrivacyDataCollectionSection</div>,
  PrivacyDataProcessingSection: () => <div>PrivacyDataProcessingSection</div>,
  PrivacyDataStorageSection: () => <div>PrivacyDataStorageSection</div>,
  PrivacyThirdPartySection: () => <div>PrivacyThirdPartySection</div>,
}));
vi.mock('@/pages/PrivacyRightsSections', () => ({
  PrivacyChildrenSection: () => <div>PrivacyChildrenSection</div>,
  PrivacyAfricanComplianceSection: () => <div>PrivacyAfricanComplianceSection</div>,
  PrivacyRetentionSection: () => <div>PrivacyRetentionSection</div>,
  PrivacyYourRightsSection: () => <div>PrivacyYourRightsSection</div>,
  PrivacyCookiesSection: () => <div>PrivacyCookiesSection</div>,
}));

vi.mock('@mui/icons-material/ArrowBack', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/ContactMail', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));
vi.mock('@mui/material/Container', () => ({ default: ({ children, ...props }: any) => <div {...props}>{children}</div> }));
vi.mock('@mui/material/Typography', () => ({ default: ({ children, component, variant, ...props }: any) => { const Tag = component || 'p'; return <Tag {...props}>{children}</Tag>; } }));
vi.mock('@mui/material/Paper', () => ({ default: ({ children, ...props }: any) => <div {...props}>{children}</div> }));
vi.mock('@mui/material/Divider', () => ({ default: (props: any) => <hr {...props} /> }));
vi.mock('@mui/material/Button', () => ({ default: ({ children, component: Comp, ...props }: any) => { if (Comp) return <Comp {...props}>{children}</Comp>; return <button {...props}>{children}</button>; } }));

import Privacy from '@/pages/Privacy';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Privacy', () => {
  it('shows the policy title, effective date, a back-home link and every section in order', () => {
    const { container, getByRole, getByText } = wrap(<Privacy />);
    expect(getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeTruthy();
    expect(getByText('Effective date: 1 April 2026 | Last updated: 1 April 2026')).toBeTruthy();
    expect(getByRole('link', { name: /Back to Home/ })).toHaveAttribute('href', '/');
    expect(getByText('Email: miltonadina@gmail.com')).toBeTruthy();
    const order = [
      'PrivacyDataCollectionSection', 'PrivacyDataProcessingSection', 'PrivacyDataStorageSection',
      'PrivacyThirdPartySection', 'PrivacyChildrenSection', 'PrivacyAfricanComplianceSection',
      'PrivacyRetentionSection', 'PrivacyYourRightsSection', 'PrivacyCookiesSection',
    ];
    const text = container.textContent ?? '';
    const positions = order.map((name) => text.indexOf(name));
    expect(positions.every((pos) => pos >= 0)).toBe(true);
    expect([...positions].sort((x, y) => x - y)).toEqual(positions);
  });
});
