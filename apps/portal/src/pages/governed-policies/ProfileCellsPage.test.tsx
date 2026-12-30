import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

/**
 * Audit J124 on the feature-08 FR-010 routes (`profile/cells`): drafts, the
 * publication of a draft and the published versions. A refused read is never
 * shown as an empty list.
 */
const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => null }),
}));

import ProfileCellsPage from './ProfileCellsPage';

const DRAFT = {
  id: '11111111-1111-4111-8111-111111111111',
  base_version: 2,
  reason: 'Add Kenya',
  cells: [{ dimension: 'country', subject: 'KE', label: 'Kenya', status: 'PLANNED' }],
  created_at: '2026-12-01T08:00:00.000Z',
};
const PUBLICATION = {
  id: '22222222-2222-4222-8222-222222222222',
  profile_version: 3,
  effective_from: '2026-12-02T08:00:00.000Z',
  approved_by: '33333333-3333-4333-8333-333333333333',
};

const page = (items: unknown[]) => ({ data: { items, next_cursor: null } });
const answerReads = () =>
  mockGet.mockImplementation((path: string) =>
    Promise.resolve(page(path === '/profile/cells/drafts' ? [DRAFT] : [PUBLICATION]))
  );

function open(key = 'first-school') {
  render(<ProfileCellsPage />);
  fireEvent.change(screen.getByLabelText(/release profile name/i), { target: { value: key } });
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
}

describe('J124 profile cells screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('reads drafts and published versions from the feature-08 routes', async () => {
    answerReads();
    open();
    expect(await screen.findByText(/Add Kenya/)).toBeInTheDocument();
    expect(await screen.findByText(/Version 3/)).toBeInTheDocument();
    for (const path of ['/profile/cells/drafts', '/profile/cells/publications']) {
      expect(mockGet).toHaveBeenCalledWith(path, { params: { profile_key: 'first-school' } });
    }
  });

  it('publishes a draft on its publication route', async () => {
    answerReads();
    mockPost.mockResolvedValue({ data: {} });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(`/profile/cells/drafts/${DRAFT.id}/publication`, {
        intent_id: expect.any(String),
      })
    );
  });

  it('saves a draft with its reason, one cell per dimension and subject', async () => {
    answerReads();
    mockPost.mockResolvedValue({ data: {} });
    open();
    const add = async (label: string) => {
      fireEvent.mouseDown(screen.getByRole('combobox', { name: /dimension/i }));
      fireEvent.click(await screen.findByRole('option', { name: 'country' }));
      fireEvent.change(screen.getByLabelText(/^subject/i), { target: { value: 'KE' } });
      fireEvent.change(screen.getByLabelText(/^label/i), { target: { value: label } });
      fireEvent.mouseDown(screen.getByRole('combobox', { name: /status/i }));
      fireEvent.click(await screen.findByRole('option', { name: 'PLANNED' }));
      fireEvent.click(screen.getByRole('button', { name: 'Add cell' }));
      await waitFor(() => expect(screen.getByLabelText(/^subject/i)).toHaveValue(''));
    };
    await screen.findByText(/Add Kenya/);
    await add('Kenya');
    await add('Kenya again');
    fireEvent.change(screen.getByLabelText(/reason for this change/i), {
      target: { value: '  Yearly review ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith('/profile/cells/drafts', {
        intent_id: expect.any(String),
        profile_key: 'first-school',
        reason: 'Yearly review',
        cells: [{ dimension: 'country', subject: 'KE', label: 'Kenya again', status: 'PLANNED' }],
      })
    );
  });

  it('shows a refusal, never an empty list, to a person who is not named', async () => {
    mockGet.mockRejectedValue({
      response: { status: 403, data: { error: { code: 'PROFILE.CAPABILITY.NOT_GRANTED' } } },
    });
    open();
    expect((await screen.findAllByText('You do not have access to this.')).length).toBe(2);
    expect(screen.queryByText('There are no drafts.')).toBeNull();
    expect(screen.queryByText('Nothing has been published.')).toBeNull();
  });

  it('shows the refusal of a write by name', async () => {
    answerReads();
    mockPost.mockRejectedValue({
      response: { status: 403, data: { error: { code: 'LIFECYCLE.STEP_UP.REQUIRED' } } },
    });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    expect(await screen.findByText(/Confirm your identity again/)).toBeInTheDocument();
  });

  it('treats an answer without a list as a failed read, not as empty', async () => {
    mockGet.mockResolvedValue({ data: {} });
    open();
    expect((await screen.findAllByText('Could not load. Try again.')).length).toBe(2);
    expect(screen.queryByText('There are no drafts.')).toBeNull();
  });

  it('does not open a name the backend refuses', () => {
    open('First-School');
    expect(mockGet).not.toHaveBeenCalled();
  });
});
