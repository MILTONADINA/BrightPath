/**
 * FR-008: printing is separately authorized and policy-bound. Without the
 * `lms.material.print` claim the print control is absent; a server refusal
 * or an out-of-scope material shows the same neutral text, so a denial never
 * reveals whether the record exists. Essential content stays reachable through
 * the text alternative without watching video.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { MaterialOfflineSection } from '@/components/lms-offline/sections/MaterialOfflineSection';
import { httpError, MATERIAL_ID, ORG_ID, renderWithQuery } from '@/tests/components/lms-offline/lms-offline-test-utils';
import { h264Only, routeSectionGets } from '@/tests/components/lms-offline/material-offline-section-test-utils';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID }),
}));

function open() {
  return renderWithQuery(<MaterialOfflineSection materialId={MATERIAL_ID} onClose={vi.fn()} canPlay={h264Only} />);
}

describe('FR-008 print authorization and the text alternative', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('hides print when the claim is disabled or the claims read fails, and sends no print request', async () => {
    for (const opts of [{ printEnabled: false }, { claimsFail: true }]) {
      get.mockReset();
      routeSectionGets(get, opts);
      const { unmount } = open();
      await screen.findByTestId('material-representations');
      await waitFor(() => expect(get).toHaveBeenCalledWith('/release/lms-claims', expect.anything()));
      expect(screen.queryByRole('button', { name: 'Print a text version' })).not.toBeInTheDocument();
      // Essential content remains reachable through the text alternative.
      expect(screen.getByRole('button', { name: 'Read the transcript' })).toBeInTheDocument();
      unmount();
    }
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the same neutral text for a policy refusal and an out-of-scope material', async () => {
    const texts: string[] = [];
    for (const failure of [
      httpError(403, 'LMS_OFFLINE.PRINT.REFUSED', { reason: 'no_policy' }),
      httpError(404, 'LMS_OFFLINE.RESOURCE.NOT_FOUND'),
    ]) {
      get.mockReset();
      post.mockReset();
      routeSectionGets(get, { printEnabled: true });
      post.mockRejectedValueOnce(failure);
      const { unmount } = open();
      fireEvent.click(await screen.findByRole('button', { name: 'Print a text version' }));
      await screen.findByText('Printing is not available for this material.');
      texts.push(screen.getByTestId('print-action').textContent ?? '');
      expect(screen.queryByText('SERVER-MESSAGE-MUST-NOT-RENDER')).not.toBeInTheDocument();
      unmount();
    }
    expect(texts[0]).toBe(texts[1]);
  });

  it('requests print without private data and with one idempotency key when authorized', async () => {
    routeSectionGets(get, { printEnabled: true });
    post.mockResolvedValueOnce({
      data: { material_id: MATERIAL_ID, print_policy_ref: 'pp-1', includes_private_data: false, format: 'accessible_text', text_alternative_ref: 'tx-1' },
    });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Print a text version' }));
    await screen.findByTestId('print-ready');
    const [url, body, config] = post.mock.calls[0] as [string, Record<string, unknown>, { headers: Record<string, string> }];
    expect(url).toBe(`/lms/materials/${MATERIAL_ID}/print`);
    expect(body.include_private_data).toBe(false);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });
});
