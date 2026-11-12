/**
 * US-69.4: choose media honestly for the one selected course material.
 * The transcript control is always present, the compatible measured
 * representation is chosen when the probe reports no HEVC decoder, and no
 * (blank) player is ever rendered.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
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

describe('US-69.4 material offline section', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('renders nothing and requests nothing without a selected material', () => {
    const { container } = renderWithQuery(<MaterialOfflineSection materialId={null} onClose={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByTestId('material-offline-section')).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('reports only the confident H.264 decoder and shows the server-chosen compatible representation', async () => {
    routeSectionGets(get);
    renderWithQuery(
      <MaterialOfflineSection materialId={MATERIAL_ID} materialTitle="Photosynthesis" onClose={vi.fn()} canPlay={h264Only} />,
    );
    expect(await screen.findByTestId(`representation-${H264.id}`)).toHaveTextContent('Chosen for this device');
    expect(screen.getByTestId(`representation-${HEVC.id}`)).toHaveTextContent('Not supported on this device');
    expect(get).toHaveBeenCalledWith(
      `/lms/materials/${MATERIAL_ID}/representations`,
      expect.objectContaining({ params: { organization_id: ORG_ID, decoders: 'h264' } }),
    );
    // HEVC is never claimed as a decoder.
    const reps = get.mock.calls.find(([url]) => String(url).endsWith('/representations'));
    expect(String((reps?.[1] as { params: { decoders?: string } }).params.decoders)).not.toContain('hevc');
  });

  it('always shows "Read the transcript" and explains why it cannot open yet', async () => {
    routeSectionGets(get);
    renderWithQuery(<MaterialOfflineSection materialId={MATERIAL_ID} onClose={vi.fn()} canPlay={h264Only} />);
    const transcript = await screen.findByRole('button', { name: 'Read the transcript' });
    expect(transcript).toBeDisabled();
    expect(transcript).toHaveAccessibleDescription(
      'This material has a transcript, but it cannot be opened in the portal yet.',
    );
  });

  it('keeps "Read the transcript" present when the material has no transcript reference', async () => {
    routeSectionGets(get, {
      representations: { items: [H264], chosen_id: H264.id, download_offered: false, text_alternative_ref: null },
    });
    renderWithQuery(<MaterialOfflineSection materialId={MATERIAL_ID} onClose={vi.fn()} canPlay={h264Only} />);
    expect(await screen.findByRole('button', { name: 'Read the transcript' })).toBeDisabled();
    expect(screen.getByText('A transcript is not available for this material yet.')).toBeInTheDocument();
  });

  it('never renders a player, a video element or a "Continue with video" control', async () => {
    routeSectionGets(get);
    renderWithQuery(<MaterialOfflineSection materialId={MATERIAL_ID} onClose={vi.fn()} canPlay={h264Only} />);
    await screen.findByTestId('material-representations');
    expect(document.querySelector('video, iframe, audio')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Continue with video' })).not.toBeInTheDocument();
  });

  it('closes through the Close control', async () => {
    routeSectionGets(get);
    const onClose = vi.fn();
    renderWithQuery(<MaterialOfflineSection materialId={MATERIAL_ID} onClose={onClose} canPlay={h264Only} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
