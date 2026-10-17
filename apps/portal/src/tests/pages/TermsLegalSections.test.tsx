import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/pages/TermsSections', () => ({
  Section: (props: any) => <div data-testid="Section">{props.children || 'Section'}</div>,
  BulletList: (props: any) => <div data-testid="BulletList">{props.children || 'BulletList'}</div>
}));

import { IntellectualPropertySection, LimitationOfLiabilitySection, IndemnificationSection, GoverningLawSection, TerminationSection, ChangesToTermsSection, ContactSection, TermsFooter } from '@/pages/TermsLegalSections';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('IntellectualPropertySection', () => {
  it('renders IntellectualPropertySection without crashing', () => {
    const { container } = wrap(<IntellectualPropertySection />);
    expect(container).toBeTruthy();
  });

  it('renders LimitationOfLiabilitySection without crashing', () => {
    const { container } = wrap(<LimitationOfLiabilitySection />);
    expect(container).toBeTruthy();
  });

  it('renders IndemnificationSection without crashing', () => {
    const { container } = wrap(<IndemnificationSection />);
    expect(container).toBeTruthy();
  });

  it('renders GoverningLawSection without crashing', () => {
    const { container } = wrap(<GoverningLawSection />);
    expect(container).toBeTruthy();
  });

  it('renders TerminationSection without crashing', () => {
    const { container } = wrap(<TerminationSection />);
    expect(container).toBeTruthy();
  });

  it('renders ChangesToTermsSection without crashing', () => {
    const { container } = wrap(<ChangesToTermsSection />);
    expect(container).toBeTruthy();
  });

  it('renders ContactSection without crashing', () => {
    const { container } = wrap(<ContactSection />);
    expect(container).toBeTruthy();
  });

  it('renders TermsFooter without crashing', () => {
    const { container } = wrap(<TermsFooter />);
    expect(container).toBeTruthy();
  });
});
