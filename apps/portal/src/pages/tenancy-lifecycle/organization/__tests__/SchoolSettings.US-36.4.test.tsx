/**
 * Feature 36 US-36.4 (FR-013 archive, FR-014 create) portal journey: the
 * create dialog sends one atomic create under a chosen group and reuses its
 * intent on retry; the archive dialog is its own transition, binds the exact
 * school name, explains that history is retained, and sends only a reason.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
vi.mock('@/lib/backend-api', () => api);

import SchoolArchiveDialog from '../SchoolArchiveDialog';
import SchoolCreateDialog from '../SchoolCreateDialog';

const group = { id: 'root-1', name: 'Lakeside Group', type: 'group', parent_organization_id: null };
const school = { id: 'leaf-1', name: 'Hillside Primary', type: 'primary', parent_organization_id: 'root-1' };

describe('US-36.4 school create dialog (FR-014)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  async function fill() {
    await userEvent.type(screen.getByLabelText(/School name/), 'Riverside Primary');
    await userEvent.click(screen.getByLabelText(/School type/));
    await userEvent.click(await screen.findByRole('option', { name: 'Primary' }));
    await userEvent.click(screen.getByLabelText(/Institution level/));
    await userEvent.click(await screen.findByRole('option', { name: 'Primary School' }));
  }

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 sends the selected institution level and needs one to submit', async () => {
    api.backendApi.post.mockResolvedValue({
      data: { id: 'c1', organization_id: 'leaf-9', school_id: 's9', group_root_id: 'root-1', display_name: 'Riverside Primary' },
    });
    render(<SchoolCreateDialog open groups={[group]} onClose={vi.fn()} onCreated={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/School name/), 'Riverside Primary');
    await userEvent.click(screen.getByLabelText(/School type/));
    await userEvent.click(await screen.findByRole('option', { name: 'Primary' }));
    expect(screen.getByRole('button', { name: 'Add school' })).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/Institution level/));
    await userEvent.click(await screen.findByRole('option', { name: 'Junior Secondary / Middle School' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add school' }));
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(1));
    expect(api.backendApi.post.mock.calls[0][1]).toMatchObject({
      school_type: 'primary',
      institution_level: 'junior-secondary',
    });
  });

  it('creates under the only group with intent_id bound to the Idempotency-Key', async () => {
    const onCreated = vi.fn();
    api.backendApi.post.mockResolvedValue({
      data: { id: 'c1', organization_id: 'leaf-9', school_id: 's9', group_root_id: 'root-1', display_name: 'Riverside Primary' },
    });
    render(<SchoolCreateDialog open groups={[group]} onClose={vi.fn()} onCreated={onCreated} />);
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Add school' }));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    const [path, body, config] = api.backendApi.post.mock.calls[0];
    expect(path).toBe('/organization/schools');
    expect(body).toEqual({
      group_root_id: 'root-1',
      display_name: 'Riverside Primary',
      school_type: 'primary',
      institution_level: 'primary',
      intent_id: expect.any(String),
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('a retry after a lost response reuses the intent (exactly one pair)', async () => {
    api.backendApi.post
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ data: { id: 'c1', organization_id: 'leaf-9', school_id: 's9', group_root_id: 'root-1', display_name: 'x' } });
    render(<SchoolCreateDialog open groups={[group]} onClose={vi.fn()} onCreated={vi.fn()} />);
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Add school' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Add school' }));
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(2));
    expect(api.backendApi.post.mock.calls[1][1].intent_id).toBe(api.backendApi.post.mock.calls[0][1].intent_id);
  });

  it('a non-group parent refusal is typed', async () => {
    api.backendApi.post.mockRejectedValue({ response: { status: 409, data: { code: 'SCHOOL.CREATE.PARENT_INVALID' } } });
    render(<SchoolCreateDialog open groups={[group]} onClose={vi.fn()} onCreated={vi.fn()} />);
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Add school' }));
    expect(await screen.findByText(/only be added directly under a group/)).toBeTruthy();
  });
});

describe('US-36.4 school archive dialog (FR-013)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('explains that history is retained and nothing is deleted', () => {
    render(<SchoolArchiveDialog open school={school} onClose={vi.fn()} onArchived={vi.fn()} />);
    expect(screen.getByText('Archiving is not deletion. After archiving:')).toBeTruthy();
    expect(screen.getByText(/history is kept and stays readable and exportable/)).toBeTruthy();
  });

  it('needs the exact school name and sends only a reason to the archive transition', async () => {
    const onArchived = vi.fn();
    api.backendApi.post.mockResolvedValue({
      data: { id: 'a1', organization_id: 'leaf-1', archived_at: '2026-11-12T00:00:00Z', blocked_operations: ['STAFF_SCHOOL_TRANSFER'] },
    });
    render(<SchoolArchiveDialog open school={school} onClose={vi.fn()} onArchived={onArchived} />);
    const submit = screen.getByRole('button', { name: 'Archive school' });
    await userEvent.type(screen.getByLabelText(/Reason/), 'Campus consolidated');
    await userEvent.type(screen.getByLabelText('Confirmation'), 'hillside primary');
    expect(submit).toHaveProperty('disabled', true);
    await userEvent.clear(screen.getByLabelText('Confirmation'));
    await userEvent.type(screen.getByLabelText('Confirmation'), 'Hillside Primary');
    await userEvent.click(submit);
    await waitFor(() => expect(onArchived).toHaveBeenCalled());
    const [path, body, config] = api.backendApi.post.mock.calls[0];
    expect(path).toBe('/organization/schools/leaf-1/archive');
    expect(body).toEqual({ reason: 'Campus consolidated', intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('a step-up refusal is explained without saving', async () => {
    api.backendApi.post.mockRejectedValue({ response: { status: 403, data: { code: 'LIFECYCLE.STEP_UP.REQUIRED' } } });
    render(<SchoolArchiveDialog open school={school} onClose={vi.fn()} onArchived={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/Reason/), 'Campus consolidated');
    await userEvent.type(screen.getByLabelText('Confirmation'), 'Hillside Primary');
    await userEvent.click(screen.getByRole('button', { name: 'Archive school' }));
    expect(await screen.findByText(/fresh authenticator code/)).toBeTruthy();
  });
});
