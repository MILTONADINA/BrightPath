// J175: the holder of alumni.contribution.link-finance picks a collected payment
// from a paged list and links it. No id is typed. One intent id is kept for one
// payment and school, through step-up and a lost answer (G5.2, INV-VERIFY-191).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { domainError, networkError, ORG_ID } from './alumni-oec-test-helpers';

const get = vi.fn();
const post = vi.fn();
const held = vi.hoisted(() => ({ ids: [] as string[], school: '' }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => get(...args), post: (...args: unknown[]) => post(...args) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'person-1' }, getCurrentOrganizationId: () => held.school }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set(held.ids) }),
}));

import ContributionLinks from '@/pages/alumni/ContributionLinks';

const URL = '/alumni/contributions/finance-links';
const row = (n: number) => ({
  finance_settlement_id: `s-${n}`, alumni_id: `a-${n}`, alumni_name: `Person ${n}`,
  relationship_version_id: `r-${n}`, receipt_number: `RCP-${n}`, payment_date: '2026-12-01',
  amount: '1000.00', currency: 'KES',
});
const page = (rows: number[], next: string | null = null) => ({
  data: { pagination: 'LIVE_KEYSET', data: rows.map(row), next_cursor: next },
});

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = () => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ContributionLinks />
      </MemoryRouter>
    </QueryClientProvider>
  );
  const view = render(tree());
  return (school: string) => {
    held.school = school;
    view.rerender(tree());
  };
}
const linkButton = (n: number) => screen.findByRole('button', { name: `Link payment RCP-${n}` });

describe('J175 linking a collected payment to an alumnus', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    held.ids = ['alumni.contribution.link-finance'];
    held.school = ORG_ID;
    get.mockImplementation(async (_url: string, config: { params: { after?: string } }) =>
      config.params.after ? page([2]) : page([1], 's-1'),
    );
  });

  it('shows nothing and reads nothing without the grant', async () => {
    held.ids = ['finance.fund.allocate'];
    open();
    expect(screen.getByText('Contribution links are unavailable for this school.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /link payment/i })).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('pages the payments of this school and sends the picked row', async () => {
    post.mockResolvedValue({ data: { id: 'f-1', family: 'finance', state: 'posted' } });
    open();
    expect(await linkButton(1)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await linkButton(2));
    expect(await screen.findByText('Payment RCP-2 linked to Person 2.')).toBeInTheDocument();
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(URL);
    expect(body).toMatchObject({ alumni_id: 'a-2', relationship_version_id: 'r-2', finance_settlement_id: 's-2' });
    expect(body.intent_id).toBe(config.headers['Idempotency-Key']);
    expect(get.mock.calls[0]).toEqual([`${URL}/payments`, { params: { organization_id: ORG_ID, limit: 25 } }]);
  });

  it.each([
    ['a lost answer', networkError()],
    ['a 503', domainError(503, null)],
    ['a 408', domainError(408, null)],
    ['an unfinished step-up', domainError(403, 'SECURITY.STEP_UP.REQUIRED')],
  ])('keeps one intent id through %s', async (_name, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValue({ data: { id: 'f-1' } });
    open();
    fireEvent.click(await linkButton(1));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.click(await linkButton(1));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('shows no other school page, and keeps the intent for a school re-entered', async () => {
    const other = '22222222-2222-4222-8222-222222222222';
    get.mockImplementation(async (_url: string, config: { params: { organization_id: string } }) =>
      config.params.organization_id === ORG_ID ? page([1]) : page([2]),
    );
    post.mockRejectedValue(networkError());
    const enter = open();
    fireEvent.click(await linkButton(1));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    enter(other);
    expect(await linkButton(2)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Person 1')).not.toBeInTheDocument();
    enter(ORG_ID);
    fireEvent.click(await linkButton(1));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('says an already linked payment is already linked', async () => {
    post.mockRejectedValue(domainError(409, 'finance_reference_already_linked'));
    open();
    fireEvent.click(await linkButton(1));
    expect(await screen.findByRole('alert')).toHaveTextContent('This payment is already linked to a contribution.');
  });

  it('never shows a failed read as an empty list', async () => {
    get.mockRejectedValue(domainError(500, null));
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No payment is waiting to be linked on this page.')).not.toBeInTheDocument();
  });
});
