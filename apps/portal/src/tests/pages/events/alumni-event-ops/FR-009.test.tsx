/**
 * FR-009: participation is recorded separately from survey, media and
 * thank-you disclosure authority. Each disclosure tab carries its own consent
 * indicator, and holding the check-in capability exposes no media, feedback
 * or messaging action.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AlumniEventOperatorView } from '@/pages/events/alumni-event-ops/AlumniEventOperatorView';
import { ORG_ID, EVENT_ID, expectNoAxeViolations, setOnline } from './ops-harness';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID }),
}));

async function openEvent() {
  await userEvent.type(screen.getByLabelText('Alumni event ID'), EVENT_ID);
}

describe('FR-009 participation is separate from media, feedback and thanks authority', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('renders nothing when no event-operation capability is held (deny by default)', () => {
    const { container } = render(<AlumniEventOperatorView />);
    expect(container).toBeEmptyDOMElement();
  });

  it('gives media, survey and thanks separate tabs, each with its own consent indicator', async () => {
    render(<AlumniEventOperatorView capabilities={new Set(['alumni.event.operate'])} />);
    await openEvent();
    for (const [tab, purpose] of [
      ['Media', 'media'],
      ['Survey and feedback', 'feedback'],
      ['Thanks', 'thanks'],
    ] as const) {
      await userEvent.click(screen.getByRole('tab', { name: tab }));
      const panel = screen.getByRole('tabpanel');
      const indicator = within(panel).getByTestId(`consent-indicator-${purpose}`);
      expect(indicator).toHaveTextContent(/Not granted by attendance/);
      // Only this tab's indicator is shown.
      expect(within(panel).queryAllByTestId(/consent-indicator-/)).toHaveLength(1);
    }
  });

  it('exposes no media, feedback or thank-you action to a check-in operator', async () => {
    render(<AlumniEventOperatorView capabilities={new Set(['alumni.event.operate', 'alumni.event.attendance'])} />);
    await openEvent();
    await userEvent.click(screen.getByRole('tab', { name: 'Media' }));
    expect(screen.queryByRole('button', { name: /media/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Survey and feedback' }));
    expect(screen.queryByRole('button', { name: /feedback/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Thanks' }));
    expect(screen.queryByRole('button', { name: /thank-you/i })).not.toBeInTheDocument();
  });

  it('states on the attendance tab that registration, check-in and attendance are separate', async () => {
    render(<AlumniEventOperatorView capabilities={new Set(['alumni.event.operate'])} />);
    await openEvent();
    expect(screen.getByText(/Doing one never permits another/)).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<AlumniEventOperatorView capabilities={new Set(['alumni.event.operate'])} />);
    await openEvent();
    await expectNoAxeViolations(container);
  });
});
