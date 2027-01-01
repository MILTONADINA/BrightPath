import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import ProfileCells, { PROFILE_CELLS_PATH } from './ProfileCells';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), requestStepUp: vi.fn(), admitted: new Set<string>() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: api.admitted, fetchedAtMs: 0 }),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => api }));

const cell = { dimension: 'locale', subject: 'en', label: 'English', status: 'EVIDENCED', evidence_ref: 'ev/en' };
let drafts: unknown[] = [];
let publications: unknown[] = [];

beforeEach(() => {
  vi.resetAllMocks();
  drafts = [];
  publications = [];
  api.requestStepUp.mockResolvedValue(true);
  api.post.mockResolvedValue({ data: {} });
  api.admitted = new Set(Object.values(NAV_OPERATION_BINDINGS));
  api.get.mockImplementation((path: string) => {
    const items = path.endsWith('/profiles') ? [{ profile_key: 'pilot', profile_version: 1 }]
      : path.endsWith('/drafts') ? drafts : publications;
    return Promise.resolve({ data: { items, next_cursor: null } });
  });
});

const open = async () => {
  render(<ProfileCells />);
  fireEvent.click(await screen.findByRole('button', { name: /pilot/ }));
};
const type = (name: RegExp, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('drafts a first cell set, keeping what was filled when the factor is not given', async () => {
  await open();
  await screen.findByText('Nothing is published for this profile.');
  type(/Subject/, 'en');
  type(/Description/, 'English');
  press('Add cell');
  type(/Reason/, 'first review');
  api.requestStepUp.mockResolvedValueOnce(false);
  press('Draft version');
  expect(await screen.findByText(/Nothing was sent/)).toBeVisible();
  expect(screen.getByRole('textbox', { name: /Reason/ })).toHaveValue('first review');
  press('Draft version');
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/profile/cells/drafts', expect.objectContaining({
    profile_key: 'pilot', reason: 'first review',
    cells: [{ dimension: 'country', subject: 'en', label: 'English', status: 'PLANNED' }],
  })));
  expect(screen.queryByRole('textbox', { name: /evidence|profile/i })).toBeNull();
});

it('publishes only the newest waiting draft, under one intent after a lost answer', async () => {
  drafts = [{ id: 'new', reason: 'newest', cells: [cell] }, { id: 'old', reason: 'older', cells: [cell] }];
  api.post.mockRejectedValueOnce(new Error('lost'));
  await open();
  expect(await screen.findByText('newest')).toBeVisible();
  expect(screen.queryByText('older')).toBeNull();
  press('Publish this draft');
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Publish this draft' })).toBeEnabled());
  press('Publish this draft');
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
  const [first, second] = api.post.mock.calls;
  expect(first[0]).toBe('/profile/cells/drafts/new/publication');
  expect(second[1]).toEqual(first[1]);
});

it('drafts a withdrawal of the published set as a new version', async () => {
  drafts = [{ id: 'd1', reason: 'review', cells: [cell] }];
  publications = [{ id: 'p1', draft_id: 'd1', profile_version: 1 }];
  await open();
  await screen.findByText('Published version 1');
  expect(screen.queryByRole('button', { name: 'Publish this draft' })).toBeNull();
  type(/Reason/, 'no longer true');
  press('Draft withdrawal of the published version');
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/profile/cells/drafts', expect.objectContaining({
    cells: [{ dimension: 'locale', subject: 'en', label: 'English', status: 'UNAVAILABLE' }],
  })));
});

it('an account the server would refuse sees a sentence and reads nothing', () => {
  api.admitted = new Set();
  render(<ProfileCells />);
  expect(screen.getByText(/not available to your account/)).toBeVisible();
  expect(api.get).not.toHaveBeenCalled();
  expect(NAV_OPERATION_BINDINGS[PROFILE_CELLS_PATH]).toBe('profile.cells.draft_list');
});
