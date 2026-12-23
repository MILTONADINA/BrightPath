import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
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
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>
}));

import { TestimonialsSection } from '@/components/landing/TestimonialsSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TestimonialsSection', () => {
  // Structure only: the quoted people/schools are unverified marketing copy and
  // are deliberately not asserted as content here.
  it('renders one level-2 section heading and, per card, avatar initials derived from that card\'s name', () => {
    wrap(<TestimonialsSection />);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
    const cards = screen.getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      const spans = card.querySelectorAll('span');
      const initialsNode = spans[spans.length - 1];
      // avatar circle -> sibling block whose first child is the person's name
      const name = initialsNode.parentElement?.nextElementSibling?.firstElementChild?.textContent ?? '';
      expect(name.length).toBeGreaterThan(0);
      expect(initialsNode.textContent).toBe(name.split(' ').map((part) => part[0]).join(''));
      expect(within(card).getAllByTestId('StarIcon').length).toBeGreaterThan(0);
    }
  });
});
