/**
 * FR-004: download is offered only when the server reports licensing,
 * privacy, expiry and storage authority (`download_offered`); otherwise the
 * approved text alternative is kept. The portal has no approved download
 * transfer in this release, so it never turns the flag into a control.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { MaterialOfflineSection } from '@/components/lms-offline/sections/MaterialOfflineSection';
import { MATERIAL_ID, ORG_ID, renderWithQuery } from '@/tests/components/lms-offline/lms-offline-test-utils';
import { h264Only, H264, HEVC, routeSectionGets } from '@/tests/components/lms-offline/material-offline-section-test-utils';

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

describe('FR-004 download authority and the text alternative', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('offers no download without download authority and keeps the transcript control', async () => {
    routeSectionGets(get, {
      representations: { items: [H264], chosen_id: H264.id, download_offered: false, text_alternative_ref: 'tx-1' },
    });
    open();
    await screen.findByTestId('material-representations');
    expect(screen.queryByRole('button', { name: 'Download' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('media-download-cost')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Read the transcript' })).toBeInTheDocument();
  });

  it('does not invent a download transfer even when the server reports full download authority', async () => {
    routeSectionGets(get, {
      representations: { items: [H264], chosen_id: H264.id, download_offered: true, text_alternative_ref: 'tx-1' },
    });
    open();
    await screen.findByTestId('material-representations');
    expect(screen.queryByRole('button', { name: 'Download' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Read the transcript' })).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('keeps the text alternative and shows the real data cost when a compatible format exists', async () => {
    routeSectionGets(get);
    open();
    expect(await screen.findByTestId('media-data-cost')).toHaveTextContent('This video is about 12 MB and may use mobile data.');
    expect(screen.getByRole('button', { name: 'Read the transcript' })).toBeInTheDocument();
  });

  it('points to the transcript, with no player, when no measured format is compatible', async () => {
    routeSectionGets(get, {
      representations: { items: [HEVC], chosen_id: null, download_offered: false, text_alternative_ref: 'tx-1' },
    });
    open();
    expect(await screen.findByTestId('media-no-compatible')).toHaveTextContent(
      'No video format for this device is available. Read the transcript instead.',
    );
    expect(screen.queryByTestId('media-data-cost')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Read the transcript' })).toBeInTheDocument();
    expect(document.querySelector('video')).toBeNull();
  });
});
