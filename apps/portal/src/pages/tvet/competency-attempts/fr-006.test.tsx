/**
 * FR-006 (BP-BLUEPRINT-0612-001): an accessible alternative or accommodation
 * preserves the required evidence and assessor authority and is recorded with
 * its approval; one lacking approval is refused, and no both-competent
 * assumption exists in the portal.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn(), post: (...args: unknown[]) => mockPost(...args) },
}));

import { AccommodationDialog } from './AccommodationDialog';
import { ComponentOutcomeDialog } from './ComponentOutcomeDialog';
import {
  ACCOMMODATION_ID,
  APPROVED_ACCOMMODATION,
  ATTEMPT,
  EVIDENCE_ID,
  ORG,
  PRACTICAL_ONLY_RULE,
  STUDENT,
  UNIT_VERSION,
  choose,
  openSelect,
  refusal,
  renderWithClient,
} from './competency-test-fixtures';

function renderAccommodation(rule = PRACTICAL_ONLY_RULE) {
  return renderWithClient(
    <AccommodationDialog
      open
      onClose={() => {}}
      organizationId={ORG}
      studentId={STUDENT}
      unitVersion={UNIT_VERSION}
      rule={rule}
      existing={[APPROVED_ACCOMMODATION]}
      onRecorded={() => {}}
    />,
  );
}

describe('FR-006 accommodations', () => {
  beforeEach(() => {
    mockPost.mockReset();
  });

  it('offers only the alternatives the rule defines, each bound to its component', async () => {
    const user = userEvent.setup();
    renderAccommodation();
    expect(await openSelect(user, 'Alternative')).toEqual(['oral-alt: oral for practical']);
  });

  it('refuses locally without an approval reference and sends nothing', async () => {
    const user = userEvent.setup();
    renderAccommodation();
    await choose(user, 'Alternative', 'oral-alt: oral for practical');
    await user.click(screen.getByRole('button', { name: 'Record' }));
    expect(await screen.findByText(/approval reference is required/i)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('records the approval with rule, unit version, learner and an Idempotency-Key', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: { ...APPROVED_ACCOMMODATION, id: 'new-acc' } });
    renderAccommodation();
    await choose(user, 'Alternative', 'oral-alt: oral for practical');
    fireEvent.change(screen.getByLabelText(/Approval reference/), { target: { value: 'ACC-2026-020' } });
    await user.click(screen.getByRole('button', { name: 'Record' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/tvet/accommodations');
    expect(body).toMatchObject({
      organization_id: ORG,
      student_id: STUDENT,
      unit_version_id: UNIT_VERSION.id,
      rule_version_id: PRACTICAL_ONLY_RULE.id,
      accommodation_key: 'oral-alt',
      approval_reference: 'ACC-2026-020',
      withdrawn: false,
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows the server refusal COMPETENCY.ACCOMMODATION_UNAPPROVED naming the missing approval', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(refusal(422, 'COMPETENCY.ACCOMMODATION_UNAPPROVED', { missing: 'accommodation_approval' }));
    renderAccommodation();
    await choose(user, 'Alternative', 'oral-alt: oral for practical');
    fireEvent.change(screen.getByLabelText(/Approval reference/), { target: { value: 'ACC-X' } });
    await user.click(screen.getByRole('button', { name: 'Record' }));
    expect(await screen.findByText(/Missing: the approval record/i)).toBeInTheDocument();
  });

  it('withdraws by appending a superseding record, never by editing', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: { ...APPROVED_ACCOMMODATION, id: 'w1', withdrawn: true, supersedes: ACCOMMODATION_ID } });
    renderAccommodation();
    await choose(user, 'Action', 'Withdraw an approval');
    await choose(user, 'Approval to withdraw', 'oral-alt (ACC-2026-014)');
    fireEvent.change(screen.getByLabelText(/Approval reference/), { target: { value: 'WD-1' } });
    await user.click(screen.getByRole('button', { name: 'Record' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0][1]).toMatchObject({ withdrawn: true, supersedes: ACCOMMODATION_ID });
  });

  it('uses the approved oral alternative for the same component and keeps the component', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: { id: 'o1', component_key: 'practical' } });
    renderWithClient(
      <ComponentOutcomeDialog
        open
        onClose={() => {}}
        organizationId={ORG}
        attempt={ATTEMPT}
        rule={PRACTICAL_ONLY_RULE}
        accommodations={[APPROVED_ACCOMMODATION]}
        onRecorded={() => {}}
      />,
    );
    await choose(user, 'Component', 'practical');
    await choose(user, 'Outcome', 'Proficient');
    await choose(user, 'Approved accommodation', 'oral-alt');
    expect(screen.getByText('Approved: ACC-2026-014')).toBeInTheDocument();
    expect(await openSelect(user, 'Evidence form')).toEqual(['oral']);
    await user.click(screen.getByRole('option', { name: 'oral' }));
    fireEvent.change(screen.getByLabelText('Evidence references'), { target: { value: EVIDENCE_ID } });
    await user.click(screen.getByRole('button', { name: 'Record outcome' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0][1]).toMatchObject({
      component_key: 'practical',
      evidence_form: 'oral',
      accommodation_id: ACCOMMODATION_ID,
    });
  });

  it('ignores a withdrawn approval when offering alternatives', async () => {
    renderWithClient(
      <ComponentOutcomeDialog
        open
        onClose={() => {}}
        organizationId={ORG}
        attempt={ATTEMPT}
        rule={PRACTICAL_ONLY_RULE}
        accommodations={[{ ...APPROVED_ACCOMMODATION, withdrawn: true }]}
        onRecorded={() => {}}
      />,
    );
    const user = userEvent.setup();
    await choose(user, 'Component', 'practical');
    expect(screen.queryByRole('combobox', { name: /^Approved accommodation/ })).toBeNull();
  });

  it('disables accommodation recording when the rule is unavailable', () => {
    renderAccommodation(null as unknown as typeof PRACTICAL_ONLY_RULE);
    expect(screen.getByRole('button', { name: 'Record' })).toBeDisabled();
  });
});
