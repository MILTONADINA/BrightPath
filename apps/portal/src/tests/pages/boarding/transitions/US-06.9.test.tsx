/**
 * US-06.9 — Record a confidential welfare support event
 * (BP-BOARDING-WELFARE-AC-001). The restricted screen shows the same state for
 * "no access" and "not found", and welfare content never reaches a toast or a
 * console line.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WelfarePage from '@/pages/boarding/WelfarePage';
import { apiError, ok, page, postCall, renderWithClient } from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const toast = vi.hoisted(() => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
const useToastSpy = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('sonner', () => toast);
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: useToastSpy }) }));

const LEARNER = '66666666-6666-4666-8666-666666666666';
const SECRET_DETAIL = 'Learner disclosed a confidential worry about home';

let consoleSpies: Array<{ mock: { calls: unknown[][] }; mockRestore: () => void }> = [];

beforeEach(() => {
  vi.clearAllMocks();
  consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => undefined),
  );
});

afterEach(() => {
  consoleSpies.forEach((spy) => spy.mockRestore());
});

async function openLearner() {
  const user = userEvent.setup();
  const view = renderWithClient(<WelfarePage />);
  await user.type(screen.getByLabelText(/Learner ID/), LEARNER);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  return { user, view };
}

describe('BPA-BOARDING D4 US-06.9', () => {
  it('BP-BOARDING-WELFARE-AC-001: denied and not found render the identical state', async () => {
    api.get.mockRejectedValueOnce(apiError(403, 'FORBIDDEN'));
    const denied = await openLearner();
    const deniedHtml = (await screen.findByTestId('boarding-denied')).outerHTML;
    expect(denied.view.container.textContent).not.toMatch(/FORBIDDEN|NOT_FOUND/);
    denied.view.unmount();

    api.get.mockRejectedValueOnce(apiError(404, 'NOT_FOUND'));
    const missing = await openLearner();
    const missingHtml = (await screen.findByTestId('boarding-denied')).outerHTML;
    expect(missingHtml).toBe(deniedHtml);
    expect(missing.view.container.textContent).not.toMatch(/FORBIDDEN|NOT_FOUND/);
  });

  it('BP-BOARDING-WELFARE-AC-001: recording an event sends the restricted DTO and leaks nothing to toasts or logs', async () => {
    api.get.mockResolvedValue(page([]));
    api.post.mockResolvedValue(ok({ id: 'w-1' }));
    const { user } = await openLearner();
    expect(await screen.findByText('No support events recorded')).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: /Support category/ }));
    await user.click(await screen.findByRole('option', { name: 'Counselling support' }));
    await user.type(screen.getByLabelText(/Support detail/), SECRET_DETAIL);
    await user.click(screen.getByRole('button', { name: 'Record support event' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const call = postCall(api.post, 0);
    expect(call.path).toBe('/boarding/welfare-events');
    expect(call.body).toEqual({
      intent_id: expect.any(String),
      learner_id: LEARNER,
      category: 'COUNSELLING_SUPPORT',
      detail: SECRET_DETAIL,
    });
    expect(await screen.findByText('The support event is recorded.')).toBeInTheDocument();
    // The detail field is cleared after the server confirms.
    expect(screen.getByLabelText(/Support detail/)).toHaveValue('');

    expect(toast.toast).not.toHaveBeenCalled();
    expect(toast.toast.success).not.toHaveBeenCalled();
    expect(toast.toast.error).not.toHaveBeenCalled();
    expect(useToastSpy).not.toHaveBeenCalled();
    for (const spy of consoleSpies) {
      for (const args of spy.mock.calls) {
        expect(JSON.stringify(args)).not.toContain(SECRET_DETAIL);
      }
    }
  });

  it('BP-BOARDING-WELFARE-AC-001: the learner id stays out of the URL', async () => {
    api.get.mockResolvedValue(page([]));
    await openLearner();
    await screen.findByText('No support events recorded');
    expect(window.location.href).not.toContain(LEARNER);
  });

  it('BP-BOARDING-WELFARE-AC-001: the screen grants no disciplinary or clinical action', async () => {
    api.get.mockResolvedValue(page([]));
    await openLearner();
    await screen.findByText('No support events recorded');
    expect(screen.queryByRole('button', { name: /disciplin|sanction|diagnos|prescri|escalat/i })).not.toBeInTheDocument();
    expect(screen.getByText(/It is not a disciplinary or clinical record/)).toBeInTheDocument();
  });
});
