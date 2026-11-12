/**
 * FR-008 (BP-BLUEPRINT-0681-AC-001): printing is separately authorized; the
 * print action exists only when the backend reports it enabled, the request
 * never asks for private data, and a refusal leaks nothing.
 */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { PrintAction } from '@/components/lms-offline/PrintAction';
import type { LmsOfflineClaims } from '@/hooks/useLmsOfflineContent';
import { httpError, MATERIAL_ID, networkError, ORG_ID, renderWithQuery } from './lms-offline-test-utils';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID }),
}));

function claims(printEnabled: boolean): { data: LmsOfflineClaims } {
  return {
    data: {
      profile_id: 'FIRST_SCHOOL_PORTAL_V1',
      claims: [
        { operation: 'lms.material.print', verified: false, enabled: printEnabled, production_ready: false, blockers: [] },
      ],
      journeys: [],
    },
  };
}

const RECEIPT = {
  material_id: MATERIAL_ID,
  print_policy_ref: 'policy-1',
  includes_private_data: false,
  format: 'accessible_text' as const,
  text_alternative_ref: 'tx-1',
};

describe('FR-008 print action', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('renders nothing when the backend reports printing not enabled', async () => {
    get.mockResolvedValueOnce(claims(false));
    const { container } = renderWithQuery(<PrintAction materialId={MATERIAL_ID} />);
    await waitFor(() => expect(get).toHaveBeenCalledWith('/release/lms-claims', { params: { organization_id: ORG_ID } }));
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders nothing when the claims read is disabled, out of scope or fails', async () => {
    for (const failure of [httpError(404, 'RELEASE.OPERATION.DISABLED'), networkError()]) {
      get.mockRejectedValueOnce(failure);
      const { container, unmount } = renderWithQuery(<PrintAction materialId={MATERIAL_ID} />);
      await waitFor(() => expect(get).toHaveBeenCalled());
      expect(container).toBeEmptyDOMElement();
      unmount();
      get.mockReset();
    }
  });

  it('requests a privacy-preserving accessible text version with one idempotent intent', async () => {
    get.mockResolvedValueOnce(claims(true));
    post.mockResolvedValueOnce({ data: RECEIPT });
    const onPrintable = vi.fn();
    renderWithQuery(
      <PrintAction materialId={MATERIAL_ID} onPrintable={onPrintable} newIntentId={() => 'intent-1'} />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Print a text version' }));
    await waitFor(() => expect(onPrintable).toHaveBeenCalledWith(RECEIPT));
    expect(post).toHaveBeenCalledWith(
      `/lms/materials/${MATERIAL_ID}/print`,
      { intent_id: 'intent-1', organization_id: ORG_ID, include_private_data: false },
      { headers: { 'Idempotency-Key': 'intent-1' } },
    );
    expect(screen.getByTestId('print-ready')).toHaveTextContent('The printable text version is ready.');
  });

  it('shows a neutral refusal without echoing the server message', async () => {
    get.mockResolvedValueOnce(claims(true));
    post.mockRejectedValueOnce(httpError(403, 'LMS_OFFLINE.PRINT.REFUSED', { reason: 'no_policy' }));
    renderWithQuery(<PrintAction materialId={MATERIAL_ID} newIntentId={() => 'intent-1'} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Print a text version' }));
    expect(await screen.findByTestId('print-refused')).toHaveTextContent('Printing is not available for this material.');
    expect(screen.queryByText('SERVER-MESSAGE-MUST-NOT-RENDER')).not.toBeInTheDocument();
    expect(screen.queryByText(/no_policy/)).not.toBeInTheDocument();
  });

  it('reuses the same intent after a transport failure and mints a new one after a refusal', async () => {
    get.mockResolvedValueOnce(claims(true));
    post
      .mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(httpError(403, 'LMS_OFFLINE.PRINT.REFUSED'))
      .mockResolvedValueOnce({ data: RECEIPT });
    const ids = ['intent-1', 'intent-2'];
    renderWithQuery(<PrintAction materialId={MATERIAL_ID} newIntentId={() => ids.shift() ?? 'extra'} />);
    const button = await screen.findByRole('button', { name: 'Print a text version' });

    fireEvent.click(button);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    await screen.findByTestId('print-refused');
    fireEvent.click(button);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));

    const keys = post.mock.calls.map((c) => (c[2] as { headers: Record<string, string> }).headers['Idempotency-Key']);
    expect(keys).toEqual(['intent-1', 'intent-1', 'intent-2']);
  });
});
