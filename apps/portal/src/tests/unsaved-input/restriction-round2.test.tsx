import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import TenantRestrictionDialog from '@/pages/tenancy-lifecycle/TenantRestrictionDialog';
import { mountGuarded, unloadPrevented } from './guard-test-helper';
import { stayInDialog } from './dialog-round2-helper';
const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, action: () => Promise<unknown>) => action() }),
}));
beforeEach(() => { api.post.mockReset(); });
for (const mode of ['restrict', 'lift'] as const) {
  it(`${mode}: protects refused draft on close, Escape, backdrop and route; releases only after receipt`, async () => {
    api.post.mockRejectedValueOnce(new Error('Refused')).mockResolvedValueOnce({ data: { id: 'restriction-1' } });
    const close = vi.fn(); const done = vi.fn();
    mountGuarded(<TenantRestrictionDialog open mode={mode} tenantId="tenant-1" tenantName="Test school"
      restrictionId="restriction-1" onClose={close} onDone={done} />);
    expect(unloadPrevented()).toBe(false);
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Keep this reason' } });
    fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: 'Test school' } });
    expect(unloadPrevented()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: mode === 'restrict' ? 'Restrict' : 'Lift restriction' }));
    await screen.findByRole('alert');
    await stayInDialog();
    expect(close).not.toHaveBeenCalled(); expect(done).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Reason/)).toHaveValue('Keep this reason');
    expect(screen.getByLabelText('Confirmation')).toHaveValue('Test school');
    expect(unloadPrevented()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: mode === 'restrict' ? 'Restrict' : 'Lift restriction' }));
    await waitFor(() => expect(done).toHaveBeenCalledWith({ id: 'restriction-1' }));
    expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    await waitFor(() => expect(unloadPrevented()).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(close).toHaveBeenCalledOnce();
  });
}
