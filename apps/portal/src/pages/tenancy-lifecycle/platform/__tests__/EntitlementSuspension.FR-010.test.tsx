/**
 * FR-010 (BP-SAAS-SUSPEND-001): suspension names entitlement keys, the
 * approved map version, an effective time and a reason; the copy says only
 * mapped operations stop and nothing is deleted; lift targets the named
 * suspension; typed refusals keep input; every call is idempotent.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const mockPost = vi.fn();
const elevated = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp: elevated }) }));
vi.mock('@/lib/backend-api', () => ({ backendApi: {
  get: async () => ({ data: { id: SUBSCRIPTION_ID, tenant_id: TENANT_ID, status: 'active' } }),
  post: (...a: unknown[]) => mockPost(...a),
} }));

import EntitlementSuspensionDialog from '../EntitlementSuspensionDialog';
import { parseEntitlementKeys } from '../EntitlementSuspensionDialog.helpers';
import { SUBSCRIPTION_ID, SUSPENSION_ID, TENANT_ID, TENANT_NAME, refusal, renderWithClient } from './render-helpers';

async function fillCommon() {
  expect(screen.queryByRole('textbox', { name: /Subscription id/ })).toBeNull();
  await screen.findByRole('option', { name: /active/i });
  fireEvent.change(screen.getByRole('combobox', { name: /Subscription/ }), { target: { value: SUBSCRIPTION_ID } });
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Unpaid after dispute window' } });
  fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: TENANT_NAME } });
}

describe('FR-010 entitlement suspension dialog', () => {
  beforeEach(() => {
    mockPost.mockReset();
  });

  it('says only mapped operations stop and nothing is removed', () => {
    renderWithClient(
      <EntitlementSuspensionDialog open mode="suspend" tenantId={TENANT_ID} tenantName={TENANT_NAME} onClose={vi.fn()} onDone={vi.fn()} />,
    );
    expect(screen.getByText(/only the operations mapped to these entitlements stop/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing is removed/)).toBeInTheDocument();
  });

  it('suspends with keys, map version and an explicit effective time', async () => {
    mockPost.mockResolvedValue({ data: { id: SUSPENSION_ID, state: 'in_force', subscription_id: SUBSCRIPTION_ID } });
    const onDone = vi.fn();
    renderWithClient(
      <EntitlementSuspensionDialog open mode="suspend" tenantId={TENANT_ID} tenantName={TENANT_NAME} onClose={vi.fn()} onDone={onDone} />,
    );
    await fillCommon();
    fireEvent.change(screen.getByLabelText(/Entitlement keys/), { target: { value: 'sms.bulk, reports.export' } });
    fireEvent.change(screen.getByLabelText(/Approved operation map version/), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Suspend entitlements' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/platform/tenants/${TENANT_ID}/subscriptions/${SUBSCRIPTION_ID}/suspensions`);
    expect(body).toMatchObject({ entitlement_keys: ['sms.bulk', 'reports.export'], map_version: 3, reason: 'Unpaid after dispute window' });
    expect(new Date(body.effective_at).toISOString()).toBe(body.effective_at);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('lifts the named suspension', async () => {
    mockPost.mockResolvedValue({ data: { id: SUSPENSION_ID, state: 'lifted', subscription_id: SUBSCRIPTION_ID } });
    renderWithClient(
      <EntitlementSuspensionDialog open mode="lift" tenantId={TENANT_ID} tenantName={TENANT_NAME} suspensionId={SUSPENSION_ID} onClose={vi.fn()} onDone={vi.fn()} />,
    );
    await fillCommon();
    fireEvent.click(screen.getByRole('button', { name: 'Lift suspension' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    expect(mockPost.mock.calls[0][0]).toBe(
      `/platform/tenants/${TENANT_ID}/subscriptions/${SUBSCRIPTION_ID}/suspensions/${SUSPENSION_ID}/lift`,
    );
  });

  it('shows an unmapped-key refusal with a next step and keeps input', async () => {
    mockPost.mockRejectedValue(refusal('ENTITLEMENT.OPERATION_MAP.UNAVAILABLE'));
    renderWithClient(
      <EntitlementSuspensionDialog open mode="suspend" tenantId={TENANT_ID} tenantName={TENANT_NAME} onClose={vi.fn()} onDone={vi.fn()} />,
    );
    await fillCommon();
    fireEvent.change(screen.getByLabelText(/Entitlement keys/), { target: { value: 'unknown.key' } });
    fireEvent.change(screen.getByLabelText(/Approved operation map version/), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Suspend entitlements' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/nothing was suspended/);
    expect(screen.getByLabelText(/Entitlement keys/)).toHaveValue('unknown.key');
  });

  it('parses keys deny-by-default', () => {
    expect(parseEntitlementKeys('a.b a.b c')).toEqual(['a.b', 'c']);
    expect(parseEntitlementKeys('')).toBeNull();
    expect(parseEntitlementKeys('Bad*Key')).toBeNull();
  });
});
