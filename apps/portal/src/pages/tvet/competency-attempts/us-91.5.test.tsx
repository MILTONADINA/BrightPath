/**
 * US-91.5 (BP-BLUEPRINT-0614-AC-001) scenario 2: an approved reassessment
 * rule with a minimum interval, a fee condition and a safety precondition.
 * Each refusal names the unmet condition and offers the remedial support and
 * appeal route; once every condition is met a new attempt is opened.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn(), post: (...args: unknown[]) => mockPost(...args) },
}));

import { OpenAttemptDialog } from './OpenAttemptDialog';
import { formatCompetencyEarliest } from './competency-copy';
import type { CompetencyRuleVersionView } from './competency-contract';
import {
  ATTEMPT,
  ORG,
  PRACTICAL_ONLY_RULE,
  STUDENT,
  UNIT_VERSION,
  refusal,
  renderWithClient,
} from './competency-test-fixtures';

const STRICT_RULE: CompetencyRuleVersionView = {
  ...PRACTICAL_ONLY_RULE,
  attemptPolicy: {
    ...PRACTICAL_ONLY_RULE.attemptPolicy!,
    minIntervalDays: 7,
    costRequired: true,
  },
};

const OFFER = {
  appealRoute: 'Registrar appeal panel',
  remedialSupport: 'Workshop coaching session',
};

function renderDialog(rule: CompetencyRuleVersionView = STRICT_RULE) {
  return renderWithClient(
    <OpenAttemptDialog
      open
      onClose={() => {}}
      organizationId={ORG}
      studentId={STUDENT}
      unitVersion={UNIT_VERSION}
      rule={rule}
      priorAttempts={1}
      onOpened={() => {}}
    />,
  );
}

async function openWith(details: Record<string, unknown>) {
  const user = userEvent.setup();
  mockPost.mockRejectedValueOnce(refusal(422, 'COMPETENCY.POLICY_PRECONDITION_FAILED', details));
  renderDialog();
  await user.click(screen.getByRole('button', { name: 'Open attempt' }));
  return screen.findByRole('alert');
}

function expectSupportAndAppeal(alert: HTMLElement) {
  expect(alert).toHaveTextContent('Support: Workshop coaching session');
  expect(alert).toHaveTextContent('Appeal route: Registrar appeal panel');
}

describe('US-91.5 reassessment conditions are enforced from policy', () => {
  beforeEach(() => mockPost.mockReset());

  it('shows the minimum interval in the policy summary only when the rule sets one', () => {
    const { unmount } = renderDialog();
    expect(screen.getByText('Minimum interval')).toBeInTheDocument();
    expect(screen.getByText('At least 7 days after the last attempt')).toBeInTheDocument();
    unmount();
    renderDialog(PRACTICAL_ONLY_RULE);
    expect(screen.queryByText('Minimum interval')).not.toBeInTheDocument();
  });

  it('a request before the interval names it with the earliest date, support and appeal route', async () => {
    const earliest = '2026-11-09T08:00:00.000Z';
    const alert = await openWith({ missing: 'min_interval', earliestPermittedAt: earliest, ...OFFER });
    expect(alert).toHaveTextContent('Too soon since the last attempt');
    expect(alert).toHaveTextContent(
      `The next attempt can be opened from ${formatCompetencyEarliest(earliest)}.`,
    );
    expectSupportAndAppeal(alert);
    expect(screen.getByRole('button', { name: 'Open attempt' })).toBeInTheDocument();
  });

  it('a request without the fee condition names the fee with support and appeal route', async () => {
    const alert = await openWith({ missing: 'cost_settlement', ...OFFER });
    expect(alert).toHaveTextContent('The reassessment fee is not settled');
    expectSupportAndAppeal(alert);
  });

  it('a request without the safety record names the precondition with support and appeal route', async () => {
    const alert = await openWith({ missing: ['ppe-briefing'], ...OFFER });
    expect(alert).toHaveTextContent('Safety preconditions not recorded: ppe-briefing.');
    expectSupportAndAppeal(alert);
    expect(screen.getByRole('checkbox', { name: 'ppe-briefing' })).toBeInTheDocument();
  });

  it('once every condition is met a new attempt with its own number is opened', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValueOnce({
      data: {
        success: true,
        data: { ...ATTEMPT, id: 'attempt-2', attempt_no: 2, support_offered: OFFER.remedialSupport },
      },
    });
    renderDialog();
    await user.click(screen.getByRole('checkbox', { name: 'ppe-briefing' }));
    await user.click(screen.getByRole('button', { name: 'Open attempt' }));
    expect(await screen.findByText(/Attempt 2 is open\./)).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(1);
    const body = mockPost.mock.calls[0][1] as { safety_confirmations: string[] };
    expect(body.safety_confirmations).toEqual(['ppe-briefing']);
  });
});
