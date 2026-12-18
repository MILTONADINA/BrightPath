import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import {
  Section,
  BulletList,
  IntroductionSection,
  ServiceDescriptionSection,
  AccountTermsSection,
  AcceptableUseSection,
  PaymentTermsSection,
  DataOwnershipSection,
  ServiceAvailabilitySection,
} from '@/pages/TermsSections';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TermsSections', () => {
  it('Section renders title and children', () => {
    wrap(<Section icon={<span>icon</span>} title="Test Section"><p>Content</p></Section>);
    expect(screen.getByText('Test Section')).toBeTruthy();
    expect(screen.getByText('Content')).toBeTruthy();
  });

  it('BulletList renders items', () => {
    wrap(<BulletList items={['Item 1', 'Item 2', 'Item 3']} />);
    expect(screen.getByText('Item 1')).toBeTruthy();
    expect(screen.getByText('Item 2')).toBeTruthy();
    expect(screen.getByText('Item 3')).toBeTruthy();
  });

  it('IntroductionSection states the binding agreement and the acceptance-by-use rule', () => {
    wrap(<IntroductionSection />);
    expect(screen.getByText(/constitute a legally binding agreement/)).toBeInTheDocument();
    expect(screen.getByText(/By accessing or using the Service, you agree to be bound by these Terms/)).toBeInTheDocument();
  });

  it('ServiceDescriptionSection renders section heading', () => {
    wrap(<ServiceDescriptionSection />);
    expect(screen.getByText('1. Service Description')).toBeTruthy();
  });

  it('AccountTermsSection renders section heading', () => {
    wrap(<AccountTermsSection />);
    expect(screen.getByText('2. Account Terms')).toBeTruthy();
  });

  it('AcceptableUseSection renders section heading', () => {
    wrap(<AcceptableUseSection />);
    expect(screen.getByText('3. Acceptable Use')).toBeTruthy();
  });

  it('PaymentTermsSection renders section heading', () => {
    wrap(<PaymentTermsSection />);
    expect(screen.getByText('4. Payment Terms')).toBeTruthy();
  });

  it('DataOwnershipSection renders section heading', () => {
    wrap(<DataOwnershipSection />);
    expect(screen.getByText('5. Data Ownership')).toBeTruthy();
  });

  it('ServiceAvailabilitySection renders section heading', () => {
    wrap(<ServiceAvailabilitySection />);
    expect(screen.getByText('6. Service Availability')).toBeTruthy();
  });
});
