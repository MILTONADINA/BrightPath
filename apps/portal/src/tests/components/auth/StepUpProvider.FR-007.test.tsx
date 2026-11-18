/**
 * Feature 82 — FR-007 / US-82.3: server step-up is surfaced as a focus-trapped,
 * labelled "Confirm it is you" dialog using the provider-backed method only;
 * a local biometric/device unlock is never offered as the confirmation, and a
 * successful confirmation never replays the denied mutation.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const backendPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => backendPost(...a) } }));
vi.mock('@/lib/auth/reauth', () => ({ performReauth: vi.fn() }));

import { StepUpProvider, MFA_STEP_UP_PATH } from '@/components/auth/StepUpProvider';
import {
  emitStepUpRequired,
  resetStepUpSignalsForTests,
  subscribeStepUpRequired,
} from '@/lib/api/step-up-signal';

function renderProvider(reauth = vi.fn().mockResolvedValue({ success: true })) {
  const utils = render(
    <MemoryRouter initialEntries={['/finance']}>
      <Routes>
        <Route path="/finance" element={<StepUpProvider reauth={reauth}><p>finance page</p></StepUpProvider>} />
        <Route path={MFA_STEP_UP_PATH} element={<p>mfa ceremony</p>} />
      </Routes>
    </MemoryRouter>,
  );
  return { ...utils, reauth };
}

describe('StepUpProvider — FR-007 / US-82.3', () => {
  beforeEach(() => {
    resetStepUpSignalsForTests();
    backendPost.mockReset();
  });
  afterEach(() => resetStepUpSignalsForTests());

  it('renders nothing extra until the transport signals a step-up', () => {
    renderProvider();
    expect(screen.getByText('finance page')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens a labelled "Confirm it is you" dialog on AUTH.REAUTH.REQUIRED', async () => {
    renderProvider();
    act(() => emitStepUpRequired({ code: 'AUTH.REAUTH.REQUIRED', correlationId: 'req-123' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    expect(dialog).toHaveAttribute('aria-describedby');
    expect(within(dialog).getByLabelText(/password/i)).toHaveAttribute('type', 'password');
    expect(within(dialog).getByText(/req-123/)).toBeInTheDocument();
  });

  it('never offers a local biometric or device unlock as the confirmation (US-82.3)', async () => {
    renderProvider();
    act(() => emitStepUpRequired({ code: 'AUTH.REAUTH.REQUIRED' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    expect(within(dialog).queryByText(/biometric|fingerprint|face id|touch id|device unlock|passkey/i)).toBeNull();
  });

  it('confirms through the provider-backed method and does not replay the mutation', async () => {
    const { reauth } = renderProvider();
    act(() => emitStepUpRequired({ code: 'AUTH.REAUTH.REQUIRED' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    fireEvent.change(within(dialog).getByLabelText(/password/i), { target: { value: 's3cret!' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(reauth).toHaveBeenCalledWith('s3cret!'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText(/try your action again/i)).toBeInTheDocument();
    expect(backendPost).not.toHaveBeenCalled();
  });

  it('keeps the dialog open with a typed error when the provider rejects', async () => {
    const reauth = vi.fn().mockResolvedValue({ success: false, error: 'That password is not correct.' });
    renderProvider(reauth);
    act(() => emitStepUpRequired({ code: 'AUTH.REAUTH.REQUIRED' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    fireEvent.change(within(dialog).getByLabelText(/password/i), { target: { value: 'wrong' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('That password is not correct.');
    expect(screen.getByRole('dialog', { name: 'Confirm it is you' })).toBeInTheDocument();
  });

  it('routes AUTH.MFA.REQUIRED to the provider MFA ceremony, not a password', async () => {
    renderProvider();
    act(() => emitStepUpRequired({ code: 'AUTH.MFA.REQUIRED' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    expect(within(dialog).queryByLabelText(/password/i)).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: /two-step verification/i }));
    expect(await screen.findByText('mfa ceremony')).toBeInTheDocument();
  });

  it('cancel closes without confirming', async () => {
    const { reauth } = renderProvider();
    act(() => emitStepUpRequired({ code: 'AUTH.REAUTH.REQUIRED' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(reauth).not.toHaveBeenCalled();
  });

  it('ignores unknown codes and drops unsafe correlation ids', async () => {
    const seen: unknown[] = [];
    const off = subscribeStepUpRequired((e) => seen.push(e));
    emitStepUpRequired({ code: 'AUTH.SOMETHING' as never });
    emitStepUpRequired({ code: 'AUTH.REAUTH.REQUIRED', correlationId: '<img src=x>' });
    off();
    emitStepUpRequired({ code: 'AUTH.REAUTH.REQUIRED' });
    expect(seen).toEqual([{ code: 'AUTH.REAUTH.REQUIRED', correlationId: null }]);
  });

  it('unsubscribes on unmount', () => {
    const { unmount } = renderProvider();
    unmount();
    expect(() => emitStepUpRequired({ code: 'AUTH.REAUTH.REQUIRED' })).not.toThrow();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
