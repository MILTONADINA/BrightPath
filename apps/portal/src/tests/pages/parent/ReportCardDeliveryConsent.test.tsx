/** Feature 31 AC-31.8-7: a guardian gives and withdraws report card delivery. */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({
  records: [] as Array<Record<string, unknown>>,
  posted: [] as Array<{ url: string; body: Record<string, unknown> }>,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'p1', tenant_id: 't1' } }),
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn((url: string) =>
      Promise.resolve({
        data: url.endsWith('/linked-students')
          ? [
              { id: 's1', first_name: 'Amina', last_name: 'L' },
              { id: 's2', first_name: 'Baraka', last_name: 'L' },
            ]
          : {
              data: server.records,
              pagination: 'LIVE_KEYSET',
              next_cursor: null,
            },
      }),
    ),
    post: vi.fn((url: string, body: Record<string, unknown>) => {
      server.posted.push({ url, body });
      server.records = [
        {
          id: 'c1',
          parent_id: 'p1',
          student_id: body.studentId,
          consent_type: body.consentType,
          granted: body.granted,
        },
      ];
      return Promise.resolve({ data: {} });
    }),
  },
}));

import ParentalConsentPage from '@/pages/parent/ParentalConsentPage';

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ParentalConsentPage />
    </QueryClientProvider>,
  );

const child = async (name: string) =>
  within(await screen.findByRole('group', { name: `Report card delivery for ${name}` }));

describe('report card delivery consent', () => {
  beforeEach(() => {
    server.records = [];
    server.posted = [];
  });

  it('is offered unanswered, with one sentence, and writes nothing by itself', async () => {
    open();
    const amina = await child('Amina L');
    expect(amina.getByText('Not given')).toBeInTheDocument();
    expect(amina.getByRole('button', { name: 'Give consent' })).toBeEnabled();
    expect(amina.queryByRole('checkbox')).toBeNull();
    expect(
      amina.getByText(
        "If you agree, the school may send this child's report card to you, the guardian answering here, when it releases report cards.",
      ),
    ).toBeInTheDocument();
    expect(server.posted).toEqual([]);
  });

  it('gives and then withdraws it for one child only, on the same page', async () => {
    open();
    await userEvent.click((await child('Amina L')).getByRole('button', { name: 'Give consent' }));
    await waitFor(async () =>
      expect((await child('Amina L')).getByText('Given')).toBeInTheDocument(),
    );
    expect((await child('Baraka L')).getByText('Not given')).toBeInTheDocument();
    await userEvent.click((await child('Amina L')).getByRole('button', { name: 'Withdraw consent' }));
    await waitFor(async () =>
      expect((await child('Amina L')).getByText('Not given')).toBeInTheDocument(),
    );
    expect(server.posted).toEqual([
      {
        url: '/parents/p1/consents/grant',
        body: { studentId: 's1', consentType: 'report_card_delivery', granted: true },
      },
      {
        url: '/parents/p1/consents/grant',
        body: { studentId: 's1', consentType: 'report_card_delivery', granted: false },
      },
    ]);
  });
});
