/** Feature 36 FR-018b: school by name, values typed, publish carries the version read. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerStepUpHandler, withStepUp } from '@/lib/web-session/step-up-broker';

vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendApi: api,
}));

const stepUp = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: stepUp.run }),
}));

import CancellationTermsPage from '../CancellationTermsPage';

const DRAFT = {
  id: 'v-1',
  version: 3,
  state: 'draft',
  notice_period_days: 11,
  appeal_period_days: 4,
  reactivation_window_days: 40,
  retained_paths: ['export'],
  source_ref: 'counsel memo',
  valid_from: '2027-01-01T00:00:00.000Z',
  valid_to: null,
};

const app = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CancellationTermsPage />
    </QueryClientProvider>
  );

const choose = async () => {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'School' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Uhuru School' }));
};

describe('Cancellation terms', () => {
  beforeEach(() => {
    api.get.mockReset().mockImplementation(async (url: string) => ({
      data: url.endsWith('/organizations')
        ? { items: [{ id: 't-1', name: 'Uhuru School' }], next_cursor: null }
        : { items: [DRAFT] },
    }));
    api.post.mockReset().mockResolvedValue({ data: {} });
    stepUp.run.mockReset().mockImplementation(withStepUp);
  });

  it('asks for the platform step-up when publishing', async () => {
    const dialog = vi.fn().mockResolvedValue(false);
    const unregister = registerStepUpHandler(dialog);
    api.post.mockRejectedValueOnce({ body: { code: 'AUTH.ELEVATION.REQUIRED' } });
    try {
      app();
      await choose();
      fireEvent.click(await screen.findByRole('button', { name: 'Publish version 3' }));
      await waitFor(() =>
        expect(stepUp.run).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE', expect.any(Function))
      );
      await waitFor(() => expect(dialog).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE', undefined));
      expect(api.post).toHaveBeenCalledTimes(1);
    } finally {
      unregister();
    }
  });

  it('publishes the version that was read', async () => {
    const unregister = registerStepUpHandler(async () => true);
    api.post.mockRejectedValueOnce({ body: { code: 'AUTH.ELEVATION.REQUIRED' } });
    try {
      app();
      await choose();
      fireEvent.click(await screen.findByRole('button', { name: 'Publish version 3' }));
      await waitFor(() =>
        expect(api.post).toHaveBeenCalledWith('/platform/cancellation-terms/t-1/versions/v-1/publications', {
          reviewed_version: 3,
        })
      );
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
      expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    } finally {
      unregister();
    }
  });

  it('starts with empty notice, refuses less than one day and saves whole numbers only', async () => {
    app();
    await choose();
    const save = screen.getByRole('button', { name: 'Save draft' });
    const notice = screen.getByRole('textbox', { name: 'Notice period (days)' });
    expect((notice as HTMLInputElement).value).toBe('');
    fireEvent.change(notice, { target: { value: '12' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Appeal period (days)' }), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Export and reactivation window (days)' }), {
      target: { value: '1.5' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Source of these terms' }), {
      target: { value: 'memo 7' },
    });
    fireEvent.change(screen.getByLabelText('Effective from'), { target: { value: '2027-02-01T08:00' } });
    expect(save).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByRole('textbox', { name: 'Export and reactivation window (days)' }), {
      target: { value: '30' },
    });
    fireEvent.change(notice, { target: { value: '0' } });
    expect(save).toHaveProperty('disabled', true);
    fireEvent.change(notice, { target: { value: '12' } });
    const dialog = vi.fn().mockResolvedValue(true);
    const unregister = registerStepUpHandler(dialog);
    api.post.mockRejectedValueOnce({ body: { code: 'AUTH.ELEVATION.REQUIRED' } });
    try {
      fireEvent.click(save);
      await waitFor(() => expect(api.post).toHaveBeenCalled());
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
      expect(dialog).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE', undefined);
      expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    } finally {
      unregister();
    }
    expect(stepUp.run).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE', expect.any(Function));
    expect(api.post.mock.calls[0][0]).toBe('/platform/cancellation-terms/t-1/versions');
    expect(api.post.mock.calls[0][1]).toMatchObject({
      notice_period_days: 12,
      appeal_period_days: 5,
      reactivation_window_days: 30,
      retained_paths: [],
    });
  });
});
