/**
 * US-69.4 / FR-004 / FR-008 / US-69.2 mount contract for the assignment
 * offline section: each feature 69 state appears only for an id the page
 * really holds; with no id nothing renders and no request is spent.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AssignmentOfflineSection } from '@/components/lms-offline/sections/AssignmentOfflineSection';
import { AssignmentsDashboardOfflineSection } from '@/components/lms-offline/sections/AssignmentsDashboardOfflineSection';
import {
  httpError,
  MATERIAL_ID,
  ORG_ID,
  QUIZ_ID,
  renderWithQuery,
  setOnline,
} from '@/tests/components/lms-offline/lms-offline-test-utils';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID }),
}));

const MB = 1024 * 1024;
const H264 = { id: 'rep-h264', codec: 'h264', container: 'mp4', byte_size: 12 * MB, measured_compatible: true };

type Route = (url: string) => Promise<unknown>;

function routeGets(opts: { printEnabled?: boolean; claimsFail?: boolean }) {
  const handler: Route = (url) => {
    if (url === '/release/lms-claims') {
      if (opts.claimsFail) return Promise.reject(httpError(404, 'RELEASE.OPERATION.DISABLED'));
      return Promise.resolve({
        data: {
          profile_id: 'FIRST_SCHOOL_PORTAL_V1',
          claims: [
            {
              operation: 'lms.material.print',
              verified: false,
              enabled: opts.printEnabled === true,
              production_ready: false,
              blockers: [],
            },
          ],
          journeys: [],
        },
      });
    }
    if (url === `/lms/materials/${MATERIAL_ID}/representations`) {
      return Promise.resolve({
        data: { items: [H264], chosen_id: H264.id, download_offered: false, text_alternative_ref: 'tx-1' },
      });
    }
    return Promise.reject(new Error(`unexpected GET ${url}`));
  };
  get.mockImplementation((url: string) => handler(url));
}

describe('US-69.4 assignment offline section', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true, false);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders nothing and calls no backend when the page holds no quiz or material id', () => {
    for (const props of [{}, { quizId: null, materialId: null }, { quizId: '  ', materialId: '' }]) {
      const { container, unmount } = renderWithQuery(<AssignmentOfflineSection {...props} />);
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the measured representation list with an always-present "Read the transcript" control (FR-004)', async () => {
    routeGets({ printEnabled: false });
    const onReadTranscript = vi.fn();
    renderWithQuery(
      <AssignmentOfflineSection materialId={MATERIAL_ID} onReadTranscript={onReadTranscript} />,
    );
    expect(await screen.findByTestId('representation-rep-h264')).toHaveTextContent('Chosen for this device');
    const transcript = screen.getByRole('button', { name: 'Read the transcript' });
    expect(transcript).toBeEnabled();
    fireEvent.click(transcript);
    expect(onReadTranscript).toHaveBeenCalledWith('tx-1');
    // Never a blank player and nothing auto-plays.
    expect(document.querySelector('video')).toBeNull();
  });

  it('keeps "Read the transcript" present (disabled with a reason) when no transcript viewer is wired', async () => {
    routeGets({ printEnabled: false });
    renderWithQuery(<AssignmentOfflineSection materialId={MATERIAL_ID} />);
    const transcript = await screen.findByRole('button', { name: 'Read the transcript' });
    expect(transcript).toBeDisabled();
    expect(screen.getByText('A transcript is not available for this material yet.')).toBeInTheDocument();
  });

  it('shows no print action when the print claim is disabled or the claims read fails (FR-008)', async () => {
    for (const opts of [{ printEnabled: false }, { claimsFail: true }]) {
      get.mockReset();
      routeGets(opts);
      const { unmount } = renderWithQuery(<AssignmentOfflineSection materialId={MATERIAL_ID} />);
      await screen.findByTestId('material-representations');
      await waitFor(() => expect(get).toHaveBeenCalledWith('/release/lms-claims', expect.anything()));
      expect(screen.queryByTestId('print-action')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Print a text version' })).not.toBeInTheDocument();
      unmount();
    }
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the print action only when isPrintAuthorized holds (FR-008)', async () => {
    routeGets({ printEnabled: true });
    renderWithQuery(<AssignmentOfflineSection materialId={MATERIAL_ID} />);
    const print = await screen.findByRole('button', { name: 'Print a text version' });
    expect(print).toBeEnabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the quiz "needs a connection" state with no request, no timer and no focus move (US-69.2)', () => {
    vi.useFakeTimers();
    const before = document.activeElement;
    const onContinueOnline = vi.fn();
    renderWithQuery(<AssignmentOfflineSection quizId={QUIZ_ID} onContinueOnline={onContinueOnline} />);
    expect(screen.getByRole('heading', { name: 'This quiz needs a connection. Connect to start.' })).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
    expect(document.activeElement).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Continue online' }));
    expect(onContinueOnline).toHaveBeenCalledTimes(1);
    expect(get).not.toHaveBeenCalled();
  });

  it('offers no connected action for the quiz when no online quiz journey is wired', () => {
    renderWithQuery(<AssignmentOfflineSection quizId={QUIZ_ID} />);
    expect(screen.getByTestId('quiz-offline-unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue online' })).not.toBeInTheDocument();
  });
});

describe('Assignments dashboard downloads placeholder (later profile)', () => {
  it('states downloads are not available in this release, offers no action and makes no request', () => {
    get.mockReset();
    render(<AssignmentsDashboardOfflineSection />);
    const placeholder = screen.getByTestId('offline-downloads-placeholder');
    expect(placeholder).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('heading', { name: 'Downloads for offline use' })).toBeInTheDocument();
    expect(screen.getByText('Not available in this release.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});
