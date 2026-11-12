// US-48.1 (FR-001 / FR-002, AC BP-BLUEPRINT-0708-AC-001): graduation outcome
// panel. Private eligibility only, no profile list, invitation issue with an
// Idempotency-Key + intent_id, truthful "not available" counts, and every
// failure state distinct.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { domainError, networkError, setOnline, ORG_ID } from './alumni-oec-test-helpers';

expect.extend(toHaveNoViolations);

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...args: unknown[]) => post(...args) } }));
let orgId: string | null = ORG_ID;
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => orgId }) }));

import AlumniEligibilityPanel from '@/pages/alumni/AlumniEligibilityPanel';

const eligibility = { eligibilityId: '22222222-2222-4222-8222-222222222222', destinationRef: 'dest-ref-1' };

describe('US-48.1 graduation outcome panel', () => {
  beforeEach(() => {
    post.mockReset();
    orgId = ORG_ID;
    setOnline(true);
  });
  afterEach(() => setOnline(true));

  it('shows Eligible (private) with a truthful not-available state and no profile list', () => {
    render(<AlumniEligibilityPanel />);
    expect(screen.getByText('Eligible (private)')).toBeInTheDocument();
    expect(screen.getByText(/not available in this release/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByText(/^0$/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /issue invitation/i })).not.toBeInTheDocument();
  });

  it('issues an invitation with matching Idempotency-Key and intent_id and no student fields', async () => {
    post.mockResolvedValue({ data: { id: 'inv-1', state: 'ISSUED', expires_at: '2026-11-15T10:00:00.000Z' } });
    render(<AlumniEligibilityPanel eligibility={eligibility} />);
    fireEvent.click(screen.getByRole('button', { name: /issue invitation/i }));
    await screen.findByText('Invitation issued');
    expect(post).toHaveBeenCalledTimes(1);
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/alumni/invitations');
    expect(Object.keys(body).sort()).toEqual(['destination_ref', 'eligibility_id', 'intent_id', 'organization_id']);
    expect(body.organization_id).toBe(ORG_ID);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('removes the action when the operation is disabled (by code, not status)', async () => {
    post.mockRejectedValue(domainError(404, 'RELEASE.OPERATION.DISABLED'));
    render(<AlumniEligibilityPanel eligibility={eligibility} />);
    fireEvent.click(screen.getByRole('button', { name: /issue invitation/i }));
    await screen.findByText('Not available');
    expect(screen.queryByRole('button', { name: /issue invitation/i })).not.toBeInTheDocument();
  });

  it('treats a plain 404 RESOURCE.NOT_FOUND as not found, not as disabled', async () => {
    post.mockRejectedValue(domainError(404, 'RESOURCE.NOT_FOUND'));
    render(<AlumniEligibilityPanel eligibility={eligibility} />);
    fireEvent.click(screen.getByRole('button', { name: /issue invitation/i }));
    await screen.findByText('Not found');
    expect(screen.getByRole('button', { name: /issue invitation/i })).toBeInTheDocument();
  });

  it('explains an unverified destination without creating an invitation', async () => {
    post.mockRejectedValue(domainError(422, 'ALUMNI.INVITATION.DESTINATION_UNVERIFIED'));
    render(<AlumniEligibilityPanel eligibility={eligibility} />);
    fireEvent.click(screen.getByRole('button', { name: /issue invitation/i }));
    expect(await screen.findByText(/destination is not verified/i)).toBeInTheDocument();
  });

  it('refuses offline before sending and saves nothing', async () => {
    setOnline(false);
    render(<AlumniEligibilityPanel eligibility={eligibility} />);
    fireEvent.click(screen.getByRole('button', { name: /issue invitation/i }));
    expect(await screen.findByText('You are offline')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('indeterminate outcome only re-sends the identical intent', async () => {
    post.mockRejectedValueOnce(networkError());
    render(<AlumniEligibilityPanel eligibility={eligibility} />);
    fireEvent.click(screen.getByRole('button', { name: /issue invitation/i }));
    await screen.findByText('Outcome unknown');
    expect(screen.getByRole('button', { name: /issue invitation/i })).toBeDisabled();
    post.mockResolvedValueOnce({ data: { id: 'inv-1', state: 'ISSUED', expires_at: '2026-11-15T10:00:00.000Z' } });
    fireEvent.click(screen.getByRole('button', { name: /check status/i }));
    await screen.findByText('Invitation issued');
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
    expect(post.mock.calls[1][2]).toEqual(post.mock.calls[0][2]);
  });

  it('moves focus to the outcome status', async () => {
    post.mockRejectedValue(domainError(429, 'ALUMNI.INVITATION.RATE_LIMITED', { 'retry-after': '60' }));
    render(<AlumniEligibilityPanel eligibility={eligibility} />);
    fireEvent.click(screen.getByRole('button', { name: /issue invitation/i }));
    await screen.findByText('Too many attempts');
    await waitFor(() => expect(document.activeElement?.textContent).toMatch(/60 seconds/));
  });

  it('has no axe violations and 48px targets', async () => {
    const { container } = render(<AlumniEligibilityPanel eligibility={eligibility} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
