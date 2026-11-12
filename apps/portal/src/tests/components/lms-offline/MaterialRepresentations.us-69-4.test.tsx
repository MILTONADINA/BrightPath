/**
 * US-69.4 (BP-BLUEPRINT-0677-AC-001, 0678-AC-001, 0681-AC-001): the measured
 * compatible representation is chosen without assuming HEVC, "Read the
 * transcript" is always present, there is never a blank player, and a
 * data-cost warning with the actual size precedes any costly transfer.
 */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { MaterialRepresentations } from '@/components/lms-offline/MaterialRepresentations';
import { formatBytes, probeDecoders } from '@/components/lms-offline/media-probe';
import type { LmsOfflineRepresentations } from '@/hooks/useLmsOfflineContent';
import { httpError, MATERIAL_ID, ORG_ID, renderWithQuery } from './lms-offline-test-utils';

const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID }),
}));

const MB = 1024 * 1024;
const H264 = { id: 'rep-h264', codec: 'h264', container: 'mp4', byte_size: 12 * MB, measured_compatible: true };
const HEVC = { id: 'rep-hevc', codec: 'hevc', container: 'mp4', byte_size: 7 * MB, measured_compatible: false };

/** h264 plays "probably"; HEVC only "maybe", which must not count as support. */
const noHevcDevice = (mime: string) =>
  mime.includes('avc1') ? 'probably' : mime.includes('hvc1') ? 'maybe' : '';

function respond(body: Partial<LmsOfflineRepresentations>) {
  get.mockResolvedValueOnce({
    data: { items: [], chosen_id: null, download_offered: false, text_alternative_ref: null, ...body },
  });
}

describe('US-69.4 media representations, transcript and data cost', () => {
  beforeEach(() => get.mockReset());

  it('reports only confident decoders, so HEVC is never assumed', () => {
    expect(probeDecoders(noHevcDevice)).toEqual(['h264']);
    expect(probeDecoders(null)).toEqual([]);
    expect(probeDecoders(() => { throw new Error('probe failed'); })).toEqual([]);
  });

  it('asks NestJS for the measured representations with the school scope and the probe', async () => {
    respond({ items: [HEVC, H264], chosen_id: H264.id, text_alternative_ref: 'tx-1' });
    renderWithQuery(<MaterialRepresentations materialId={MATERIAL_ID} canPlay={noHevcDevice} />);
    await screen.findByTestId('material-representations');
    expect(get).toHaveBeenCalledWith(`/lms/materials/${MATERIAL_ID}/representations`, {
      params: { organization_id: ORG_ID, decoders: 'h264' },
    });
  });

  it('marks the server-chosen compatible representation and the unsupported HEVC one', async () => {
    respond({ items: [HEVC, H264], chosen_id: H264.id, text_alternative_ref: 'tx-1' });
    renderWithQuery(<MaterialRepresentations materialId={MATERIAL_ID} canPlay={noHevcDevice} />);
    expect(await screen.findByTestId('representation-rep-h264')).toHaveTextContent('Chosen for this device');
    expect(screen.getByTestId('representation-rep-hevc')).toHaveTextContent('Not supported on this device');
  });

  it('always offers "Read the transcript" and passes the server reference', async () => {
    const onReadTranscript = vi.fn();
    respond({ items: [H264], chosen_id: H264.id, text_alternative_ref: 'tx-1' });
    renderWithQuery(
      <MaterialRepresentations materialId={MATERIAL_ID} canPlay={noHevcDevice} onReadTranscript={onReadTranscript} />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Read the transcript' }));
    expect(onReadTranscript).toHaveBeenCalledWith('tx-1');
  });

  it('keeps the transcript control present and explained when no transcript reference exists', async () => {
    respond({ items: [H264], chosen_id: H264.id, text_alternative_ref: null });
    renderWithQuery(<MaterialRepresentations materialId={MATERIAL_ID} canPlay={noHevcDevice} />);
    const button = await screen.findByRole('button', { name: 'Read the transcript' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('A transcript is not available for this material yet.');
  });

  it('never renders a blank player: no compatible format points to the transcript instead', async () => {
    respond({ items: [HEVC], chosen_id: null, text_alternative_ref: 'tx-1' });
    const { container } = renderWithQuery(
      <MaterialRepresentations materialId={MATERIAL_ID} canPlay={noHevcDevice} onReadTranscript={vi.fn()} />,
    );
    expect(await screen.findByTestId('media-no-compatible')).toHaveTextContent(
      'No video format for this device is available. Read the transcript instead.',
    );
    expect(container.querySelector('video, audio, iframe')).toBeNull();
    expect(screen.getByRole('button', { name: 'Read the transcript' })).toBeEnabled();
  });

  it('shows the data-cost warning with the actual size before the opt-in video action', async () => {
    const onContinueWithVideo = vi.fn();
    respond({ items: [H264], chosen_id: H264.id, text_alternative_ref: 'tx-1' });
    renderWithQuery(
      <MaterialRepresentations
        materialId={MATERIAL_ID}
        canPlay={noHevcDevice}
        onContinueWithVideo={onContinueWithVideo}
      />,
    );
    const cost = await screen.findByTestId('media-data-cost');
    expect(cost).toHaveTextContent('This video is about 12 MB and may use mobile data.');
    const go = screen.getByRole('button', { name: 'Continue with video' });
    expect(go).toHaveAccessibleDescription('This video is about 12 MB and may use mobile data.');
    expect(onContinueWithVideo).not.toHaveBeenCalled();
    fireEvent.click(go);
    expect(onContinueWithVideo).toHaveBeenCalledWith('rep-h264');
  });

  it('offers download only when the server offers it, after its own data-cost warning', async () => {
    respond({ items: [H264], chosen_id: H264.id, download_offered: false, text_alternative_ref: 'tx-1' });
    const first = renderWithQuery(
      <MaterialRepresentations materialId={MATERIAL_ID} canPlay={noHevcDevice} onDownload={vi.fn()} />,
    );
    await screen.findByTestId('material-representations');
    expect(screen.queryByRole('button', { name: 'Download' })).not.toBeInTheDocument();
    first.unmount();

    const onDownload = vi.fn();
    respond({ items: [H264], chosen_id: H264.id, download_offered: true, text_alternative_ref: 'tx-1' });
    renderWithQuery(<MaterialRepresentations materialId={MATERIAL_ID} canPlay={noHevcDevice} onDownload={onDownload} />);
    expect(await screen.findByTestId('media-download-cost')).toHaveTextContent(
      'This download is about 12 MB and may use mobile data.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(onDownload).toHaveBeenCalledWith('rep-h264');
  });

  it('shows a skeleton while loading and one neutral text when disabled or out of scope', async () => {
    get.mockReturnValueOnce(new Promise(() => undefined));
    const loading = renderWithQuery(<MaterialRepresentations materialId={MATERIAL_ID} canPlay={noHevcDevice} />);
    expect(screen.getByTestId('lms-offline-skeleton')).toHaveAttribute('aria-busy', 'true');
    loading.unmount();

    get.mockRejectedValueOnce(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    renderWithQuery(<MaterialRepresentations materialId={MATERIAL_ID} canPlay={noHevcDevice} />);
    await waitFor(() => expect(screen.getByTestId('lms-offline-not-available')).toHaveTextContent('This is not available.'));
    expect(screen.queryByText('SERVER-MESSAGE-MUST-NOT-RENDER')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Read the transcript' })).not.toBeInTheDocument();
  });

  it('formats sizes from the actual byte count', () => {
    expect(formatBytes(12 * MB)).toBe('12 MB');
    expect(formatBytes(1.5 * MB)).toBe('1.5 MB');
    expect(formatBytes(2048)).toBe('2 KB');
  });
});
