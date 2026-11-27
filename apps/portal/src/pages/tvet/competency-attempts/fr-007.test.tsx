/**
 * FR-007 (BP-BLUEPRINT-0613-001): only a currently qualified and independent
 * assessor may create an immutable component outcome in the exact accreditor
 * vocabulary. The portal offers only the rule's components and vocabulary,
 * sends no derived result or assessor identity, shows the server's
 * independence/qualification refusals, and offers no edit or delete.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn(), post: (...args: unknown[]) => mockPost(...args) },
}));

import { ComponentOutcomeDialog } from './ComponentOutcomeDialog';
import {
  ATTEMPT,
  EVIDENCE_ID,
  ORG,
  PRACTICAL_ONLY_RULE,
  choose,
  networkLoss,
  openSelect,
  refusal,
  renderWithClient,
} from './competency-test-fixtures';

function renderDialog(rule = PRACTICAL_ONLY_RULE) {
  return renderWithClient(
    <ComponentOutcomeDialog
      open
      onClose={() => {}}
      organizationId={ORG}
      attempt={ATTEMPT}
      rule={rule}
      accommodations={[]}
      onRecorded={() => {}}
    />,
  );
}

async function fillPractical(user: ReturnType<typeof userEvent.setup>) {
  await choose(user, 'Component', 'practical');
  await choose(user, 'Outcome', 'Proficient');
  await choose(user, 'Evidence form', 'observation');
  fireEvent.change(screen.getByLabelText('Evidence references'), { target: { value: EVIDENCE_ID } });
}

describe('FR-007 ComponentOutcomeDialog', () => {
  beforeEach(() => {
    mockPost.mockReset();
  });

  it('offers only the components the rule composes and only its vocabulary values', async () => {
    const user = userEvent.setup();
    renderDialog();
    expect(await openSelect(user, 'Component')).toEqual(['practical']);
    await user.keyboard('{Escape}');
    const values = await openSelect(user, 'Outcome');
    expect(values).toEqual(['Proficient', 'Distinction', 'Developing']);
    expect(values).not.toContain('Competent (C)');
    expect(values).not.toContain('Not Yet Competent (NYC)');
  });

  it('posts exactly the DTO fields with a matching Idempotency-Key and no overall result', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: { id: 'o1', component_key: 'practical' } });
    renderDialog();
    await fillPractical(user);
    await user.click(screen.getByRole('button', { name: 'Record outcome' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/tvet/attempts/${ATTEMPT.id}/components`);
    expect(Object.keys(body).sort()).toEqual(
      ['component_key', 'evidence_form', 'evidence_refs', 'intent_id', 'organization_id', 'value'].sort(),
    );
    expect(body).not.toHaveProperty('overall_result');
    expect(body).not.toHaveProperty('assessor_staff_id');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/cannot be edited or deleted/i)).toBeInTheDocument();
  });

  it('shows the independence refusal from COMPETENCY.ASSESSOR_NOT_INDEPENDENT', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(refusal(403, 'COMPETENCY.ASSESSOR_NOT_INDEPENDENT'));
    renderDialog();
    await fillPractical(user);
    await user.click(screen.getByRole('button', { name: 'Record outcome' }));
    expect(
      await screen.findByText('You trained this learner; another assessor is required for this component.'),
    ).toBeInTheDocument();
  });

  it('shows the qualification refusal from COMPETENCY.ASSESSOR_NOT_QUALIFIED', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(refusal(403, 'COMPETENCY.ASSESSOR_NOT_QUALIFIED'));
    renderDialog();
    await fillPractical(user);
    await user.click(screen.getByRole('button', { name: 'Record outcome' }));
    expect(await screen.findByText(/no current assessor qualification/i)).toBeInTheDocument();
  });

  it('shows the COMPONENT_NOT_IN_RULE refusal without storing anything', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(refusal(422, 'COMPETENCY.COMPONENT_NOT_IN_RULE'));
    renderDialog();
    await fillPractical(user);
    await user.click(screen.getByRole('button', { name: 'Record outcome' }));
    expect(await screen.findByText(/not part of the rule for this unit/i)).toBeInTheDocument();
  });

  it('retries a lost response with the same intent so no second outcome is created', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValueOnce(networkLoss()).mockResolvedValueOnce({ data: { id: 'o1', component_key: 'practical' } });
    renderDialog();
    await fillPractical(user);
    await user.click(screen.getByRole('button', { name: 'Record outcome' }));
    await user.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
  });

  it('disables entry when the rule is unavailable instead of guessing a vocabulary', () => {
    renderDialog(null as unknown as typeof PRACTICAL_ONLY_RULE);
    expect(screen.getByText(/Outcome entry is disabled/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record outcome' })).toBeDisabled();
  });

  it('offers no edit or delete action', () => {
    renderDialog();
    expect(screen.queryByRole('button', { name: /edit|delete/i })).toBeNull();
  });
});
