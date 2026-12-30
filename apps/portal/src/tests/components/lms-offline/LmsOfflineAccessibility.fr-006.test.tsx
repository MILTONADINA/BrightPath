/**
 * FR-006 (BP-BLUEPRINT-0679-AC-001): the feature 69 portal controls are
 * reachable and operable by keyboard/switch, have named roles, meet the
 * 48 x 48 CSS px target, wrap instead of clipping at large text, announce
 * changes politely and move focus to a state shown after an action.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MaterialRepresentations } from '@/components/lms-offline/MaterialRepresentations';
import { PrintAction } from '@/components/lms-offline/PrintAction';
import { QuizOfflineUnavailable } from '@/components/lms-offline/QuizOfflineUnavailable';
import { LmsOfflineBanner } from '@/components/lms-offline/LmsOfflineBanner';
import { LmsOfflineErrorState } from '@/components/lms-offline/LmsOfflineStates';
import { lmsTouchTarget } from '@/components/lms-offline/LmsOfflineStates.helpers';
import { MATERIAL_ID, ORG_ID, renderWithQuery, setOnline } from './lms-offline-test-utils';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID }),
}));

const MB = 1024 * 1024;
const canPlayH264 = (mime: string) => (mime.includes('avc1') ? 'probably' : '');

function routeGets() {
  get.mockImplementation((url: string) => {
    if (url === '/release/lms-claims') {
      return Promise.resolve({
        data: {
          profile_id: 'p',
          claims: [{ operation: 'lms.material.print', verified: false, enabled: true, production_ready: false, blockers: [] }],
          journeys: [],
        },
      });
    }
    return Promise.resolve({
      data: {
        items: [{ id: 'rep-h264', codec: 'h264', container: 'mp4', byte_size: 3 * MB, measured_compatible: true }],
        chosen_id: 'rep-h264',
        download_offered: false,
        text_alternative_ref: 'tx-1',
      },
    });
  });
}

describe('FR-006 accessible LMS offline, media and print controls', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true, false);
    onlineManager.setOnline(true);
  });
  afterEach(() => vi.restoreAllMocks());

  it('reaches every media and print control by keyboard in reading order and activates with Enter or Space', async () => {
    routeGets();
    const user = userEvent.setup();
    const onReadTranscript = vi.fn();
    const onContinueWithVideo = vi.fn();
    renderWithQuery(
      <>
        <MaterialRepresentations
          materialId={MATERIAL_ID}
          canPlay={canPlayH264}
          onReadTranscript={onReadTranscript}
          onContinueWithVideo={onContinueWithVideo}
        />
        <PrintAction materialId={MATERIAL_ID} />
      </>,
    );
    const transcript = await screen.findByRole('button', { name: 'Read the transcript' });
    const video = screen.getByRole('button', { name: 'Continue with video' });
    const print = await screen.findByRole('button', { name: 'Print a text version' });

    await user.tab();
    expect(transcript).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onReadTranscript).toHaveBeenCalledWith('tx-1');
    await user.tab();
    expect(video).toHaveFocus();
    await user.keyboard(' ');
    expect(onContinueWithVideo).toHaveBeenCalledWith('rep-h264');
    await user.tab();
    expect(print).toHaveFocus();
  });

  it('sizes every touch/switch target at least 48 x 48 CSS px and lets labels wrap', () => {
    const sx = lmsTouchTarget;
    expect(sx.minHeight).toBeGreaterThanOrEqual(48);
    expect(sx.minWidth).toBeGreaterThanOrEqual(48);
    expect(sx.whiteSpace).toBe('normal');
  });

  it('announces connectivity changes through a polite status region, never an assertive alert', () => {
    renderWithQuery(<LmsOfflineBanner />);
    setOnline(false);
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('region', { name: 'Connection status' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('moves focus to the quiz "needs a connection" heading when it is shown after an action', () => {
    renderWithQuery(
      <QuizOfflineUnavailable
        error={{ kind: 'quiz_unavailable', code: 'LMS_OFFLINE.QUIZ.UNAVAILABLE', recovery: 'continue_online_when_connected' }}
        onContinueOnline={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'This quiz needs a connection. Connect to start.' })).toHaveFocus();
  });

  it('gives errors a role, a next step and no echoed content', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    renderWithQuery(<LmsOfflineErrorState error={{ kind: 'network', code: null, recovery: null }} onRetry={onRetry} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('This could not be loaded. Check your connection and try again.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('exposes the loading state to assistive technology', () => {
    get.mockReturnValue(new Promise(() => undefined));
    renderWithQuery(<MaterialRepresentations materialId={MATERIAL_ID} canPlay={canPlayH264} />);
    expect(screen.getByRole('status', { name: 'Loading the available formats' })).toHaveAttribute('aria-busy', 'true');
  });
});
