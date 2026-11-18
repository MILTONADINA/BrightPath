/**
 * Feature 36 FR-016 (BP-SCHOOL-RENAME-001): the rename dialog sends only the
 * new label and base_version (never archive, parent, tenant or identity
 * fields), binds intent_id to the Idempotency-Key, reuses that intent on a
 * retry, shows the returned version, and on a stale base_version shows the
 * current version and requires a fresh confirmation under a new intent.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
vi.mock('@/lib/backend-api', () => api);

import SchoolRenameDialog from '../SchoolRenameDialog';

const school = { id: 'leaf-1', name: 'Old Name', type: 'secondary', parent_organization_id: 'root-1' };

function renderDialog(onRenamed = vi.fn()) {
  render(<SchoolRenameDialog open school={school} onClose={vi.fn()} onRenamed={onRenamed} />);
  return { onRenamed };
}

async function typeName(value: string) {
  const field = screen.getByLabelText(/New school name/);
  await userEvent.clear(field);
  await userEvent.type(field, value);
}

describe('FR-016 school rename dialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('sends only display_name, base_version and an intent bound to the Idempotency-Key', async () => {
    api.backendApi.post.mockResolvedValue({
      data: { id: 'v1', organization_id: 'leaf-1', version: 1, display_name: 'New Name', previous_name: 'Old Name', created_at: '2026-11-12T00:00:00Z' },
    });
    renderDialog();
    await typeName('New Name');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));

    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.backendApi.post.mock.calls[0];
    expect(path).toBe('/organization/schools/leaf-1/name-versions');
    expect(Object.keys(body).sort()).toEqual(['base_version', 'display_name', 'intent_id']);
    expect(body).toMatchObject({ display_name: 'New Name', base_version: 0 });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Saved as name version 1/)).toBeTruthy();
    expect(screen.getByText(/Previous name: “Old Name”/)).toBeTruthy();
  });

  it('reports the returned version to the page when closed', async () => {
    const version = { id: 'v1', organization_id: 'leaf-1', version: 1, display_name: 'New Name', previous_name: 'Old Name', created_at: '' };
    api.backendApi.post.mockResolvedValue({ data: version });
    const { onRenamed } = renderDialog();
    await typeName('New Name');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Done' }));
    expect(onRenamed).toHaveBeenCalledWith(version);
  });

  it('a retry after a lost response reuses the same intent (one version)', async () => {
    api.backendApi.post
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ data: { id: 'v1', organization_id: 'leaf-1', version: 1, display_name: 'New Name', previous_name: 'Old Name', created_at: '' } });
    renderDialog();
    await typeName('New Name');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(2));
    expect(api.backendApi.post.mock.calls[1][1].intent_id).toBe(api.backendApi.post.mock.calls[0][1].intent_id);
  });

  it('a stale base_version shows the current version and needs a new intent to resubmit', async () => {
    api.backendApi.post.mockRejectedValueOnce({
      response: { status: 409, data: { code: 'SCHOOL.NAME.VERSION_CONFLICT', details: { current_version: 3 } } },
    });
    api.backendApi.post.mockResolvedValueOnce({
      data: { id: 'v4', organization_id: 'leaf-1', version: 4, display_name: 'New Name', previous_name: 'Other', created_at: '' },
    });
    renderDialog();
    await typeName('New Name');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(await screen.findByText(/The school name changed since you opened it/)).toBeTruthy();
    expect(screen.getByText('Replaces name version 3.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(2));
    const [first, second] = api.backendApi.post.mock.calls.map((call) => call[1]);
    expect(second.base_version).toBe(3);
    expect(second.intent_id).not.toBe(first.intent_id);
  });

  it('offline: nothing is sent', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    renderDialog();
    await typeName('New Name');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(await screen.findByText('You are offline; nothing was saved.')).toBeTruthy();
    expect(api.backendApi.post).not.toHaveBeenCalled();
  });

  it('copy states a name grants no access', () => {
    renderDialog();
    expect(screen.getByText(/a name never changes anyone/)).toBeTruthy();
  });
});
