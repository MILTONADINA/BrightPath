// Spec: features/feature-62-institution-model.md US-62.7 — Screen Requirements
// "Academic structure (university)": drafts with Publish as a separate action,
// version history, conflict banner on concurrent change.
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));

import { UnitVersionsPanel } from './UnitVersionsPanel';

const version = (overrides: Record<string, unknown> = {}) => ({
  id: 'v1',
  organization_id: 'school-a',
  stable_id: 'fac-1',
  version_no: 1,
  supersedes_id: null,
  description: null,
  publication_state: 'draft',
  published_at: null,
  created_at: '2026-11-12T08:00:00Z',
  authority_effect: 'none',
  faculty_name: 'Science',
  faculty_code: 'SCI',
  ...overrides,
});

describe('US-62.7 faculty and department version screens', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('shows the version history and offers Publish only on the latest draft', async () => {
    get.mockResolvedValue({
      data: { data: [version({ id: 'v2', version_no: 2 }), version({ id: 'v1', version_no: 1, publication_state: 'published' })], meta: { limit: 25, hasMore: false, nextCursor: null } },
    });
    render(<UnitVersionsPanel kind="faculty" stableId="fac-1" />);
    expect(await screen.findByRole('table', { name: 'Version history' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Publish' })).toHaveLength(1);
    expect(screen.getByText('Published')).toBeInTheDocument();
  });

  it('saving a draft is separate from publishing and sends the base version, intent id and Idempotency-Key', async () => {
    get.mockResolvedValue({ data: { data: [version({ id: 'v1', publication_state: 'published' })], meta: { limit: 25, hasMore: false, nextCursor: null } } });
    post.mockResolvedValue({ data: version({ id: 'v2', version_no: 2 }) });
    render(<UnitVersionsPanel kind="faculty" stableId="fac-1" />);
    await screen.findByRole('table', { name: 'Version history' });
    await userEvent.type(screen.getByLabelText('Name'), 'Sciences');
    await userEvent.type(screen.getByLabelText('Code'), 'SCI');
    await userEvent.click(screen.getByRole('button', { name: 'Save new draft' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/university/faculties/fac-1/versions');
    expect(body).toMatchObject({ faculty_name: 'Sciences', faculty_code: 'SCI', base_version_id: 'v1' });
    expect(typeof body.intent_id).toBe('string');
    expect(config.headers['Idempotency-Key']).toMatch(/^[A-Za-z0-9_-]{8,128}$/);
    expect(await screen.findByText('Draft saved. Publishing is a separate step.')).toBeInTheDocument();
  });

  it('a concurrent change shows the conflict banner, by error code', async () => {
    get.mockResolvedValue({ data: { data: [version()], meta: { limit: 25, hasMore: false, nextCursor: null } } });
    post.mockRejectedValue({ response: { status: 409, data: { error: { code: 'TERTIARY.VERSION.CONFLICT' } } } });
    render(<UnitVersionsPanel kind="department" stableId="dep-1" />);
    await screen.findByRole('table', { name: 'Version history' });
    await userEvent.type(screen.getByLabelText('Name'), 'Computing');
    await userEvent.type(screen.getByLabelText('Code'), 'CS');
    await userEvent.click(screen.getByRole('button', { name: 'Save new draft' }));
    expect(await screen.findByText(/Someone else changed this department at the same time/)).toBeInTheDocument();
  });

  it('a denied caller sees a permission message, not data', async () => {
    get.mockRejectedValue({ response: { status: 403 } });
    render(<UnitVersionsPanel kind="faculty" stableId="fac-1" />);
    expect(await screen.findByText('You do not have permission to manage this structure.')).toBeInTheDocument();
  });
});
