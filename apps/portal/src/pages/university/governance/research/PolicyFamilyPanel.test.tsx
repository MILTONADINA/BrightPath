import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import { PolicyFamilyPanel } from './PolicyFamilyPanel';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));
const scope = { organization_id: 'school', programme_id: 'programme' };
const scheduled = { id: 'later', version: 4, valid_from: '2032-01-01T00:00:00Z', valid_to: null };
const draft = {
  id: 'draft',
  version: 5,
  expected_head_id: scheduled.id,
  valid_from: '2030-05-01T00:00:00Z',
  valid_to: '2031-01-01T00:00:00Z',
  publishable: true,
  values: { viva_required: false },
  reason: 'review',
};
const show = (end: string | null) => {
  api.get.mockImplementation(async (url: string) => ({
    data: url.endsWith('/current')
      ? { id: 'now', version: 2 }
      : {
          head_id: scheduled.id,
          scheduled,
          items: [{ ...draft, valid_to: end }],
          next_before_revision: null,
        },
  }));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PolicyFamilyPanel family="examiner_rules" scope={scope} />
    </QueryClientProvider>
  );
};
beforeEach(() => {
  api.post.mockReset().mockResolvedValue({ data: {} });
});
function submit(label: string) {
  const dialog = within(screen.getByRole('dialog'));
  for (const field of dialog.getAllByRole('textbox'))
    fireEvent.change(field, { target: { value: 'minutes' } });
  const send = dialog.getByRole('button', { name: label });
  fireEvent.click(send);
  fireEvent.click(send);
}

it.each([draft.valid_to, null])(
  'reviews the exact window ending %s and warns before superseding',
  async (end) => {
    show(end);
    fireEvent.click(await screen.findByRole('button', { name: 'Publish version 5' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(end ?? 'no end date');
    expect(dialog).toHaveTextContent(draft.valid_from);
    expect(dialog).toHaveTextContent('viva required: false');
    expect(dialog).toHaveTextContent(/supersede scheduled version 4/i);
    submit('Publish');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      expect.stringMatching(/publications$/),
      expect.objectContaining({
        ...scope,
        draft_id: draft.id,
        expected_head_id: scheduled.id,
        valid_from: draft.valid_from,
        valid_to: end,
      })
    );
  }
);

it('names the scheduled target beside the current version and retries only that intent', async () => {
  show(null);
  expect(await screen.findByText('In force: version 2')).toBeVisible();
  expect(screen.getByText(/Scheduled: version 4/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Withdraw version 4' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Withdraw version 4');
  const grant = vi.fn().mockResolvedValue(true);
  const unregister = registerStepUpHandler(grant);
  try {
    api.post.mockRejectedValueOnce({ code: 'AUTH.ELEVATION.REQUIRED' });
    for (const input of document.querySelectorAll('input[type="datetime-local"]'))
      fireEvent.change(input, { target: { value: '2032-04-01T00:00' } });
    submit('Withdraw');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(grant).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0]).toEqual(api.post.mock.calls[1]);
    expect(api.post.mock.calls[0][1]).toMatchObject({
      expected_head_id: 'later',
      intent_id: expect.any(String),
    });
  } finally {
    unregister();
  }
});
