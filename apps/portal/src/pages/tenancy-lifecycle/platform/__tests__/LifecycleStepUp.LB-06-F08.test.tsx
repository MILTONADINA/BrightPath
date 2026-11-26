/**
 * Feature 36 "Step-up for tenant lifecycle" (LB-06-F08; BP-TENANT-RESTRICT-001,
 * BP-SAAS-ACTIVATE-001): restrict, lift and subscription activation open the
 * mounted step-up ceremony for PLATFORM_TENANT_LIFECYCLE when the backend
 * answers AUTH.ELEVATION.REQUIRED, and retry the SAME intent once, only after
 * the server granted that purpose. Cancel keeps the original refusal.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), elevate: vi.fn() }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...a: unknown[]) => mocks.get(...a), post: (...a: unknown[]) => mocks.post(...a) },
}));
vi.mock('@/lib/web-session/bff-elevation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/web-session/bff-elevation')>()),
  elevateBffSession: mocks.elevate,
}));
vi.mock('../platform-lifecycle-shared', async () => {
  const actual = await vi.importActual<typeof import('../platform-lifecycle-shared')>('../platform-lifecycle-shared');
  return { ...actual, offerTermsDigest: vi.fn(async () => 'a'.repeat(64)) };
});

import { StepUpProvider } from '@/components/web-session/useStepUp';
import TenantRestrictionDialog from '../../TenantRestrictionDialog';
import SubscriptionActivationDialog from '../SubscriptionActivationDialog';
import { TENANT_ID, TENANT_NAME, approvedOffer, refusal, renderWithClient } from './render-helpers';

const FACTOR = { ref: '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d', label: 'Phone' };
const RESTRICTION_ID = '66666666-6666-4666-8666-666666666666';
const elevationRequired = () => refusal('AUTH.ELEVATION.REQUIRED', 403);

function confirmStepUp() {
  const password = document.querySelector<HTMLInputElement>('#step-up-password');
  const code = document.querySelector<HTMLInputElement>('#step-up-code');
  if (!password || !code) throw new Error('step-up fields not mounted');
  fireEvent.change(password, { target: { value: 'correct horse battery' } });
  fireEvent.change(code, { target: { value: '123456' } });
  const dialog = screen.getByRole('dialog', { name: 'Confirm it is you' });
  fireEvent.click(within(dialog).getByRole('button', { name: /confirm/i }));
}

function fillRestriction() {
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Unpaid invoices' } });
  fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: TENANT_NAME } });
}

describe('LB-06-F08 lifecycle screens start the PLATFORM_TENANT_LIFECYCLE step-up', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
    mocks.elevate.mockResolvedValue({
      kind: 'elevated',
      purpose: 'PLATFORM_TENANT_LIFECYCLE',
      expiresAt: new Date().toISOString(),
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    mocks.post.mockReset();
    mocks.get.mockReset();
  });

  it('BP-TENANT-RESTRICT-001 restrict steps up for PLATFORM_TENANT_LIFECYCLE and retries the same intent once', async () => {
    mocks.post.mockRejectedValueOnce(elevationRequired()).mockResolvedValueOnce({ data: { id: RESTRICTION_ID } });
    const onDone = vi.fn();
    renderWithClient(
      <StepUpProvider factors={[FACTOR]}>
        <TenantRestrictionDialog open mode="restrict" tenantId={TENANT_ID} tenantName={TENANT_NAME} onClose={vi.fn()} onDone={onDone} />
      </StepUpProvider>,
    );
    fillRestriction();
    fireEvent.click(screen.getByRole('button', { name: 'Restrict' }));
    expect(await screen.findByText(/Create, change or retire a school account/)).toBeInTheDocument();
    confirmStepUp();
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ id: RESTRICTION_ID }));
    expect(mocks.elevate).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: 'PLATFORM_TENANT_LIFECYCLE', factorRef: FACTOR.ref }),
    );
    expect(mocks.post).toHaveBeenCalledTimes(2);
    expect(mocks.post.mock.calls[0][0]).toBe(`/platform/tenants/${TENANT_ID}/restrictions`);
    expect(mocks.post.mock.calls[1][1].intent_id).toBe(mocks.post.mock.calls[0][1].intent_id);
  });

  it('BP-TENANT-RESTRICT-001 lift steps up for PLATFORM_TENANT_LIFECYCLE; cancel keeps the refusal and sends nothing more', async () => {
    mocks.post.mockRejectedValue(elevationRequired());
    const onDone = vi.fn();
    renderWithClient(
      <StepUpProvider factors={[FACTOR]}>
        <TenantRestrictionDialog
          open
          mode="lift"
          tenantId={TENANT_ID}
          tenantName={TENANT_NAME}
          restrictionId={RESTRICTION_ID}
          onClose={vi.fn()}
          onDone={onDone}
        />
      </StepUpProvider>,
    );
    fillRestriction();
    fireEvent.click(screen.getByRole('button', { name: 'Lift restriction' }));
    const stepUp = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    fireEvent.click(within(stepUp).getByRole('button', { name: /cancel/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(mocks.post).toHaveBeenCalledTimes(1);
    expect(mocks.post.mock.calls[0][0]).toBe(`/platform/tenants/${TENANT_ID}/restrictions/${RESTRICTION_ID}/lift`);
    expect(mocks.elevate).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('BP-SAAS-ACTIVATE-001 activation steps up for PLATFORM_TENANT_LIFECYCLE and retries the same intent once', async () => {
    mocks.get.mockResolvedValue({ data: { items: [approvedOffer({ price_amount: '0.00' })], next_cursor: null } });
    mocks.post.mockRejectedValueOnce(elevationRequired()).mockResolvedValueOnce({ data: { id: 't1', state: 'active' } });
    const onDone = vi.fn();
    renderWithClient(
      <StepUpProvider factors={[FACTOR]}>
        <SubscriptionActivationDialog open tenantId={TENANT_ID} tenantName={TENANT_NAME} onClose={vi.fn()} onDone={onDone} />
      </StepUpProvider>,
    );
    fireEvent.mouseDown(await screen.findByRole('combobox'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText(/first-school v2/));
    fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: 'first-school v2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate terms' }));
    expect(await screen.findByText(/Create, change or retire a school account/)).toBeInTheDocument();
    confirmStepUp();
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ id: 't1', state: 'active' }));
    expect(mocks.elevate).toHaveBeenCalledWith(expect.objectContaining({ purpose: 'PLATFORM_TENANT_LIFECYCLE' }));
    expect(mocks.post).toHaveBeenCalledTimes(2);
    expect(mocks.post.mock.calls[0][0]).toBe(`/platform/tenants/${TENANT_ID}/subscriptions`);
    expect(mocks.post.mock.calls[1][1].intent_id).toBe(mocks.post.mock.calls[0][1].intent_id);
  });
});
