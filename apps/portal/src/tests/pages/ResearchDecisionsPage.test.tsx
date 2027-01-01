/**
 * Feature 77 FR-031 / FR-035 (J016, J017): the panel and capability decision
 * screen. Only the signed-in school and the transport are stand-ins.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

import ResearchDecisionsPage from '@/pages/university/governance/research-decisions/ResearchDecisionsPage';

const ROOT = '/university/governance/research-decisions';
const APPOINTMENT = {
  id: 'decision-1',
  action: 'appoint',
  resource_id: 'seat-1',
  subject_user_id: 'user-2',
  subject_name: 'Amina Otieno',
  project_id: 'project-1',
  project_title: 'Soil salinity',
  capability: null,
  valid_from: '2026-01-01T00:00:00.000Z',
  valid_to: '2030-01-01T00:00:00.000Z',
  ended: false,
};

type Query = { params: { kind?: string } };

function answer(items: unknown[]) {
  api.get.mockImplementation(async (path: string, query: Query) => {
    if (path === `${ROOT}/choices`) {
      if (query.params.kind === 'capability')
        return {
          data: {
            items: [{ id: 'research.supervisor.assign', label: 'School assignment authority' }],
            next_cursor: null,
          },
        };
      const choice =
        query.params.kind === 'project'
          ? { id: 'project-1', label: 'Soil salinity' }
          : { id: 'user-2', label: 'Amina Otieno (S-2)' };
      return { data: { items: [choice], next_cursor: null } };
    }
    return { data: { items, next_cursor: null } };
  });
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ResearchDecisionsPage />
    </QueryClientProvider>
  );

async function choose(dialog: HTMLElement, label: RegExp, option: string) {
  fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

const type = (dialog: HTMLElement, label: RegExp, value: string) =>
  fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });

function evidence(dialog: HTMLElement) {
  type(dialog, /^Reason/, 'Board minute');
  type(dialog, /^Evidence reference/, 'MIN-12');
  type(dialog, /^Evidence provenance/, 'Registrar file');
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset().mockResolvedValue({ data: {} });
});

describe('research decision screen', () => {
  it('lists decisions by name for the school', async () => {
    answer([APPOINTMENT]);
    show();
    expect(await screen.findByText(/Amina Otieno: panel of Soil salinity/)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(ROOT, { params: { organization_id: 'school-1' } });
  });

  it('issues only a capability selected from the school route', async () => {
    answer([]);
    show();
    const issue = await screen.findByRole('button', { name: 'Issue a capability' });
    await waitFor(() => expect(issue).toBeEnabled());
    fireEvent.click(issue);
    const dialog = await screen.findByRole('dialog');
    await choose(dialog, /Capability/, 'School assignment authority');
    await choose(dialog, /Person/, 'Amina Otieno (S-2)');
    type(dialog, /^Valid from/, '2031-01-01T09:00');
    type(dialog, /^Valid to/, '2032-01-01T09:00');
    evidence(dialog);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        `${ROOT}/capability-issues`,
        expect.objectContaining({
          capability: 'research.supervisor.assign',
          subject_user_id: 'user-2',
          organization_id: 'school-1',
        })
      )
    );
  });

  it('appoints a panel member chosen from lists', async () => {
    answer([]);
    show();
    const appoint = await screen.findByRole('button', { name: 'Appoint to a panel' });
    await waitFor(() => expect(appoint).toBeEnabled());
    fireEvent.click(appoint);
    const dialog = await screen.findByRole('dialog');
    await choose(dialog, /Project/, 'Soil salinity');
    await choose(dialog, /Person/, 'Amina Otieno (S-2)');
    type(dialog, /^Valid from/, '2031-01-01T09:00');
    type(dialog, /^Valid to/, '2032-01-01T09:00');
    evidence(dialog);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post).toHaveBeenCalledWith(
      `${ROOT}/appointments`,
      expect.objectContaining({
        organization_id: 'school-1',
        project_id: 'project-1',
        subject_user_id: 'user-2',
        reason: 'Board minute',
        evidence: 'MIN-12',
        provenance: 'Registrar file',
      })
    );
  });
});
