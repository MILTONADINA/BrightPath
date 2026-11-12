/**
 * US-07.5 (BP-HEALTH-EMERGENCY-ACTION-001): emergency action screen behaviour.
 * Written for the batch run; not executed by the authoring group.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const state = vi.hoisted(() => ({
  scopes: { options: [] as { value: string; label: string }[], available: false },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: vi.fn(), patch: vi.fn() },
}));

vi.mock('@/hooks/clinical/useClinicalEmergency', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/clinical/useClinicalEmergency')>(
    '@/hooks/clinical/useClinicalEmergency',
  );
  return { ...actual, useEmergencyDisclosureScopes: () => state.scopes };
});

import { backendApi } from '@/lib/api/backendApi';
import EmergencyActionPage from '@/pages/clinical/emergency/EmergencyActionPage';

const LEARNER = '6f1c2d3e-4a5b-4c6d-8e7f-901234567890';
const post = backendApi.post as unknown as ReturnType<typeof vi.fn>;

function renderPage(search = `?learner_id=${LEARNER}`) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/clinical/emergency${search}`]}>
        <EmergencyActionPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fillForm() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('combobox', { name: /minimum disclosure/i }));
  await user.click(await screen.findByRole('option', { name: 'Clinical lead only' }));
  await user.type(screen.getByRole('textbox', { name: /reason/i }), 'Learner collapsed in class');
  return user;
}

const envelope = (code: string) => ({ response: { data: { success: false, error: { code } } } });

describe('BPA-CLINICAL US-07.5', () => {
  beforeEach(() => {
    post.mockReset();
    state.scopes = {
      options: [{ value: 'clinical_lead', label: 'Clinical lead only' }],
      available: true,
    };
  });

  it('BP-HEALTH-EMERGENCY-ACTION-AC-001: shows the emergency-procedure reminder and manual procedure without any request', () => {
    renderPage();
    expect(screen.getByTestId('emergency-reminder')).toHaveTextContent(
      'This app does not replace your emergency procedure.',
    );
    expect(screen.getByTestId('emergency-reminder')).toHaveTextContent(
      'does not authorize any diagnosis or treatment',
    );
    expect(screen.getByRole('heading', { name: 'Manual procedure' })).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('BP-HEALTH-EMERGENCY-ACTION-AC-001: keeps the action disabled when no disclosure vocabulary is configured', () => {
    state.scopes = { options: [], available: false };
    renderPage();
    expect(screen.getByRole('button', { name: 'Record break-glass action' })).toBeDisabled();
    expect(screen.getByText(/No disclosure scopes are set up/)).toBeInTheDocument();
  });

  it('BP-HEALTH-EMERGENCY-ACTION-AC-001: requires a reason before the one-tap action is enabled', async () => {
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('combobox', { name: /minimum disclosure/i }));
    await user.click(await screen.findByRole('option', { name: 'Clinical lead only' }));
    expect(screen.getByRole('button', { name: 'Record break-glass action' })).toBeDisabled();
  });

  it('BP-HEALTH-EMERGENCY-ACTION-AC-001: records actor reason and minimum disclosure with an Idempotency-Key bound to the intent', async () => {
    post.mockResolvedValueOnce({
      data: { id: 'a1', review_state: 'review_required', dispatch_state: 'indeterminate', replayed: false },
    });
    renderPage();
    const user = await fillForm();
    await user.click(screen.getByRole('button', { name: 'Record break-glass action' }));

    await screen.findByTestId('emergency-recorded');
    expect(post).toHaveBeenCalledTimes(1);
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/clinical/emergency-actions');
    expect(body).toEqual({
      learner_id: LEARNER,
      intent_id: expect.any(String),
      reason: 'Learner collapsed in class',
      disclosure_scope: 'clinical_lead',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(Object.keys(body)).not.toContain('verified');
    expect(screen.getByTestId('emergency-review-chip')).toHaveTextContent('Waiting for review');
    expect(screen.getByTestId('emergency-dispatch-chip')).toHaveTextContent('Notification not confirmed');
    expect(screen.getByTestId('emergency-recorded')).toHaveTextContent(
      'This record does not confirm the learner is safe.',
    );
  });

  it('BP-HEALTH-EMERGENCY-ACTION-AC-001: shows the release-disabled response as not available in this release', async () => {
    post.mockRejectedValueOnce(envelope('RELEASE_AUTHORITY_UNAVAILABLE'));
    renderPage();
    const user = await fillForm();
    await user.click(screen.getByRole('button', { name: 'Record break-glass action' }));

    expect(await screen.findByTestId('release-unavailable')).toHaveTextContent(
      'Not available in this release',
    );
    expect(screen.getByRole('button', { name: 'Record break-glass action' })).toBeDisabled();
    expect(screen.getByRole('heading', { name: 'Manual procedure' })).toBeInTheDocument();
  });

  it('BP-HEALTH-EMERGENCY-ACTION-AC-001: a lost response shows the outage banner and retries only the same intent', async () => {
    post.mockRejectedValueOnce({ request: {}, message: 'timeout' });
    post.mockResolvedValueOnce({
      data: { id: 'a1', review_state: 'review_required', dispatch_state: 'sent', replayed: true },
    });
    renderPage();
    const user = await fillForm();
    await user.click(screen.getByRole('button', { name: 'Record break-glass action' }));

    expect(await screen.findByTestId('not-confirmed')).toBeInTheDocument();
    expect(screen.getByTestId('outage-banner')).toHaveTextContent('Follow your manual emergency procedure');
    expect(screen.getByRole('link', { name: 'Open the manual procedure' })).toHaveAttribute(
      'href',
      '#manual-emergency-procedure',
    );
    expect(screen.getByRole('button', { name: 'Record break-glass action' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Retry the same request' }));
    await screen.findByTestId('emergency-recorded');
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
    expect(post.mock.calls[1][2].headers['Idempotency-Key']).toBe(
      post.mock.calls[0][2].headers['Idempotency-Key'],
    );
    expect(screen.getByText(/no second record was made/)).toBeInTheDocument();
  });

  it('BP-HEALTH-EMERGENCY-ACTION-AC-001: an actor without a current window is told to follow the manual procedure', async () => {
    post.mockRejectedValueOnce(envelope('FORBIDDEN'));
    renderPage();
    const user = await fillForm();
    await user.click(screen.getByRole('button', { name: 'Record break-glass action' }));

    await waitFor(() =>
      expect(screen.getByTestId('error-denied')).toHaveTextContent(
        "You don't have a current emergency or break-glass window.",
      ),
    );
    expect(screen.getByTestId('error-denied')).toHaveTextContent('Support reference: FORBIDDEN');
  });
});
