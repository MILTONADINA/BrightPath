/**
 * Feature 60 FR-025 on the routed screen: the menu entry follows the stored
 * school grant, the school is the acting one, and no identifier is typed.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ post: vi.fn(), admitted: new Set<string>() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: state.post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: state.admitted, fetchedAtMs: Date.now() }),
}));

import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import PolicyVersionPage from '@/pages/conduct/authority/PolicyVersionPage';

const HREF = '/admin/conduct/policy';
const CAPABILITY = 'conduct.policy.publish';

const offered = (ids: string[]) =>
  filterNavigation(
    buildNavigationItems(() => true, 'development'),
    { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
    { mode: 'development' },
  ).items.map((item) => item.href);

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const publish = () => fireEvent.click(screen.getByRole('button', { name: 'Publish policy version' }));

beforeEach(() => {
  state.post.mockReset().mockResolvedValue({ data: { id: 'x' } });
  state.admitted = new Set([CAPABILITY]);
});

describe('conduct policy screen', () => {
  it('has a menu entry for a stored holder and nobody else', () => {
    expect(offered([CAPABILITY])).toContain(HREF);
    expect(offered(['BP-GRANT-ISSUE-001'])).not.toContain(HREF);
  });

  it('refuses a person without the grant', () => {
    state.admitted = new Set();
    render(<PolicyVersionPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('You cannot open this page.');
    expect(screen.queryByRole('button', { name: 'Publish policy version' })).toBeNull();
  });

  it('publishes for the acting school, typing no identifier', async () => {
    render(<PolicyVersionPage />);
    expect(screen.queryByLabelText(/\bid\b/i)).toBeNull();
    type(/^Jurisdiction/, 'KE');
    type(/^In force from/, '2027-01-05');
    type(/^Appeal window/, '14');
    type(/^Permitted outcome types/, 'counselling\n\nsuspension ');
    publish();
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post).toHaveBeenCalledWith('/disciplinary/conduct-policy-versions', {
      intent_id: expect.any(String),
      organization_id: 'school-1',
      jurisdiction: 'KE',
      effective_from: new Date('2027-01-05T00:00:00').toISOString(),
      appeal_window_days: 14,
      allowed_outcome_types: ['counselling', 'suspension'],
    });
    expect(await screen.findByText('Policy version published.')).toBeInTheDocument();
  });

  it('FR-027 retries the same content with the same intent', async () => {
    state.post.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    render(<PolicyVersionPage />);
    type(/^Jurisdiction/, 'KE');
    type(/^In force from/, '2027-01-05');
    publish();
    await screen.findByRole('alert');
    publish();
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(2));
    expect(state.post.mock.calls[1][1].intent_id).toBe(state.post.mock.calls[0][1].intent_id);
  });

  it.each([
    [{ response: { status: 500, data: {} } }, 'Could not save. Try again.'],
    [
      { response: { status: 403, data: { code: 'SECURITY.STEP_UP.REQUIRED' } } },
      'Confirm your sign-in with your second factor, then try again.',
    ],
    [
      { response: { status: 503, data: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } } },
      "This is not available in your school's release.",
    ],
  ])('announces a refused publish', async (error, message) => {
    state.post.mockRejectedValue(error);
    render(<PolicyVersionPage />);
    type(/^Jurisdiction/, 'KE');
    type(/^In force from/, '2027-01-05');
    publish();
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });
});
