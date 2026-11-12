import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { InstitutionSetupWizard, TYPE_NOTE } from './InstitutionSetupWizard';
import { InstitutionPolicyEditor } from './InstitutionPolicyEditor';

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

beforeEach(() => {
  api.post.mockReset();
  api.get.mockReset();
  api.put.mockReset();
});

/** US-62.2 screen: type is classification only; one leaf + one profile. */
describe('US-62.2 institution setup wizard', () => {
  it('shows the "does not turn on features" note next to the type field', () => {
    render(<InstitutionSetupWizard />);
    expect(screen.getAllByText(new RegExp(TYPE_NOTE)).length).toBeGreaterThan(0);
  });

  it('shows the denied state when the backend refuses a group-root role without a leaf grant', async () => {
    api.post.mockRejectedValue({ response: { status: 403, data: { message: 'No role row' } } });
    render(<InstitutionSetupWizard />);
    fireEvent.change(screen.getByLabelText(/Institution name/), { target: { value: 'Campus' } });
    fireEvent.mouseDown(screen.getByLabelText(/Institution type/));
    fireEvent.click(await screen.findByRole('option', { name: 'University' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create institution' }));
    expect(await screen.findByText('Access denied')).toBeTruthy();
    const [, body, config] = api.post.mock.calls[0];
    expect(body).not.toHaveProperty('tenant_id');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });
});

/** US-62.3 screen: incomplete policy names the missing element. */
describe('US-62.3 institution policy editor', () => {
  it('lists the missing elements returned by POLICY_INCOMPLETE', async () => {
    api.get.mockResolvedValue({ data: { items: [], next_before_version_no: null } });
    api.put.mockRejectedValue({
      response: { status: 422, data: { code: 'INSTITUTION.POLICY.INCOMPLETE', details: { missing: ['guardian', 'age.age_of_majority_years'] } } },
    });
    render(<InstitutionPolicyEditor organizationId="22222222-2222-4222-8222-222222222222" />);
    await waitFor(() => expect(screen.getByText('No policy has been published yet.')).toBeTruthy());
    fireEvent.change(screen.getByLabelText(/Effective from/), { target: { value: '2026-01-01T00:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish new version' }));
    expect(await screen.findByText(/Missing: Guardian policy, Age of majority/)).toBeTruthy();
  });
});
