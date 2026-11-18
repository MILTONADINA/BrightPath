/**
 * US-04.7: Lead inbox conversion (staff side).
 * BP-LEAD-CONVERSION-IDENTITY-AC-001, BP-BLUEPRINT-0192-R01-AC-001, BP-BLUEPRINT-0382-R01-AC-001.
 * Converting the same lead twice (lost response) yields one lineage; the body
 * carries no identity field; no account, guardian, payer link or consent is
 * implied; a disabled lead operation renders the denied state.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import LeadInbox from '@/pages/admissions/LeadInbox';
import { APP_ID, LEAD_ID, ORG, apiError, lostResponse, postCall, renderAt } from './admissions-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111',
    user: { id: '66666666-6666-4666-8666-666666666666' },
  }),
}));

const LONG_NAME = 'Nomvula Thandiwe Mbali-Ndlovu wa Kgosi Sekhukhune the Second of Polokwane';
const lead = (overrides: Record<string, unknown> = {}) => ({
  id: LEAD_ID,
  purpose: 'ADMISSIONS_ENQUIRY',
  channel: 'EMAIL',
  contact_name: LONG_NAME,
  contact_value: 'parent@example.test',
  lead_state: 'PENDING_FOLLOW_UP',
  received_at: '2026-11-01T08:00:00.000Z',
  retention_expires_at: '2027-11-01T08:00:00.000Z',
  latest_disposition: 'APPROVED_FOR_APPLICATION',
  ...overrides,
});
const emptyPage = { limit: 25, hasMore: false, nextCursor: null };

function routeGets(leads: unknown[]) {
  mockGet.mockImplementation((path: string) =>
    path === '/leads'
      ? Promise.resolve({ data: { data: leads, meta: emptyPage } })
      : Promise.resolve({ data: { data: [], opted_out: false, meta: emptyPage } }),
  );
}

const show = () => renderAt('/admissions/leads', '/admissions/leads', <LeadInbox />);
const conversion = { id: 'conv-1', lead_id: LEAD_ID, application_id: APP_ID, application_state: 'DRAFT', created_at: '' };

async function openConvert() {
  show();
  fireEvent.click(await screen.findByRole('button', { name: LONG_NAME }));
  fireEvent.click(await screen.findByRole('button', { name: 'Convert to application' }));
  return screen.findByRole('dialog');
}

describe('US-04.7 Lead conversion screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('lists leads with purpose, channel, owner, opt-out flag and long names intact', async () => {
    routeGets([lead()]);
    show();
    const table = await screen.findByRole('table', { name: 'Leads' });
    expect(within(table).getByText(LONG_NAME)).toBeInTheDocument();
    expect(within(table).getByText('ADMISSIONS_ENQUIRY')).toBeInTheDocument();
    expect(within(table).getByText('EMAIL')).toBeInTheDocument();
    expect(within(table).getByText('Not assigned')).toBeInTheDocument();
    expect(within(table).getByText('No')).toBeInTheDocument();
    const [path, config] = mockGet.mock.calls[0] as [string, { params: Record<string, unknown> }];
    expect(path).toBe('/leads');
    expect(config.params.organization_id).toBe(ORG);
    expect(Number(config.params.limit)).toBeLessThanOrEqual(100);
  });

  it('converts with an identity-free body and shows the single returned lineage', async () => {
    routeGets([lead()]);
    mockPost.mockResolvedValueOnce({ data: conversion });
    const dialog = await openConvert();
    expect(dialog).toHaveTextContent(/no account, guardian or\s+payer link, and no marketing consent/);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Convert' }));
    const lineage = await screen.findByTestId('admissions-lineage');
    expect(lineage).toHaveTextContent(APP_ID);
    expect(lineage).toHaveTextContent('DRAFT');
    const { path, body, headers } = postCall(mockPost);
    expect(path).toBe(`/leads/${LEAD_ID}/conversion`);
    expect(Object.keys(body).sort()).toEqual(['intent_id', 'organization_id']);
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    expect(within(dialog).queryByRole('button', { name: 'Convert' })).not.toBeInTheDocument();
  });

  it('replays a lost conversion with the same intent and shows one lineage', async () => {
    routeGets([lead()]);
    mockPost.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: conversion });
    const dialog = await openConvert();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Convert' }));
    expect(await within(dialog).findByText(/Not confirmed/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retry the same request' }));
    await screen.findByTestId('admissions-lineage');
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(postCall(mockPost, 1).body.intent_id).toBe(postCall(mockPost, 0).body.intent_id);
    expect(screen.getAllByTestId('admissions-lineage')).toHaveLength(1);
  });

  it('shows a not-approved refusal without implying a conversion', async () => {
    routeGets([lead({ latest_disposition: null })]);
    mockPost.mockRejectedValueOnce(apiError(409, 'ADMISSIONS.LEAD.NOT_APPROVED'));
    const dialog = await openConvert();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Convert' }));
    expect(await within(dialog).findByText('This lead is not approved for an application yet.')).toBeInTheDocument();
    expect(screen.queryByTestId('admissions-lineage')).not.toBeInTheDocument();
  });

  it('does not offer conversion for an opted-out lead', async () => {
    routeGets([lead({ latest_disposition: 'OPT_OUT' })]);
    show();
    fireEvent.click(await screen.findByRole('button', { name: LONG_NAME }));
    expect(await screen.findByRole('button', { name: 'Convert to application' })).toBeDisabled();
  });

  it('renders the denied state while lead operations are disabled', async () => {
    mockGet.mockRejectedValue(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    show();
    expect(await screen.findByTestId('admissions-denied')).toBeInTheDocument();
    await waitFor(() => expect(mockPost).not.toHaveBeenCalled());
  });
});
