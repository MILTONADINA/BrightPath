import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  ProviderCallbackStatusCards,
} from './ProviderCallbackStatusCards';
import { V1_CALLBACK_PROVIDERS } from './ProviderCallbackStatusCards.helpers';

// Row US-55.1 (feature 55, Screen Requirements): V1 shows email as the only
// callback provider; every other provider is "Not enabled". Unreported
// facts render as "Unavailable", never as an invented value.

function renderCards(providers = V1_CALLBACK_PROVIDERS) {
  return render(
    <MemoryRouter>
      <ProviderCallbackStatusCards providers={providers} />
    </MemoryRouter>,
  );
}

describe('US-55.1 ProviderCallbackStatusCards', () => {
  it('US-55.1 V1 shows email only; every other provider is Not enabled', () => {
    const { container } = renderCards();
    const email = container.querySelector('[data-provider="email"]') as HTMLElement;
    expect(within(email).getByText('Disabled')).toBeInTheDocument();
    for (const card of container.querySelectorAll('[data-provider]')) {
      if (card.getAttribute('data-provider') === 'email') continue;
      expect(within(card as HTMLElement).getByText('Not enabled')).toBeInTheDocument();
    }
  });

  it('US-55.1 last verified callback time and reconciliation count are Unavailable without an endpoint', () => {
    const { container } = renderCards();
    const email = container.querySelector('[data-provider="email"]') as HTMLElement;
    expect(within(email).getAllByText('Unavailable')).toHaveLength(2);
  });

  it('US-55.1 renders reported facts and the Degraded state as text', () => {
    renderCards([
      {
        id: 'email',
        name: 'Email',
        purpose: 'Delivery status',
        state: 'Degraded',
        lastVerifiedCallbackAt: '2026-11-12T08:00:00.000Z',
        reconciliationCount: 4,
      },
    ]);
    expect(screen.getByText('Degraded')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /review receipts/i })).toHaveAttribute(
      'href',
      '/admin/integrations/callbacks',
    );
  });
});
