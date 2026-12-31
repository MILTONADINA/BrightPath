import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

import ResearchSupervisorsPage from './ResearchSupervisorsPage';

const root = '/university/research';
function show() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ResearchSupervisorsPage />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockImplementation(async (path: string) => ({
    data: path.endsWith('supervisor-projects')
      ? { projects: [] }
      : path.endsWith('choices')
        ? {
            staff: [{ id: 'staff', label: 'Amina' }],
            learners: [{ id: 'student', label: 'Ayo' }],
            codes: ['PHD'],
          }
        : { data: [] },
  }));
});

describe('research supervisor records', () => {
  it('uses the selected staff, qualification and learner without typed ids', async () => {
    show();
    fireEvent.change(await screen.findByLabelText('Supervisor'), { target: { value: 'staff' } });
    expect(api.get).toHaveBeenCalledWith(`${root}/supervisor-choices`, {
      params: { organization_id: 'school-1' },
    });
    fireEvent.change(await screen.findByLabelText('Qualification'), { target: { value: 'PHD' } });
    fireEvent.change(screen.getByLabelText('Valid from'), {
      target: { value: '2025-01-01T09:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Record qualification' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${root}/staff/staff/qualifications`, {
        code: 'PHD',
        valid_from: new Date('2025-01-01T09:00').toISOString(),
      })
    );
    fireEvent.change(screen.getByLabelText('Other person'), { target: { value: 'student' } });
    const button = screen.getByRole('button', { name: 'Record conflict' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${root}/staff/staff/conflicts`, {
        person_id: 'student',
      })
    );
    expect(screen.queryByText(/withdraw/i)).toBeNull();
  });
  it('approves a draft and assigns by project title, then ends with a reason', async () => {
    let assigned = false;
    api.get.mockImplementation(async (path: string) => {
      if (path.endsWith('choices'))
        return { data: { staff: [{ id: 'staff', label: 'Amina' }], learners: [], codes: ['PHD'] } };
      if (path.endsWith('supervisor-projects'))
        return { data: { projects: [{ id: 'study', label: 'Soil study', version: 2 }] } };
      if (path.endsWith('assignments'))
        return { data: { items: assigned ? [{ id: 'assignment', role: 'supervisor' }] : [] } };
      return {
        data: {
          data: path.endsWith('qualifications')
            ? [{ id: 'draft', code: 'PHD', pending: true, valid_from: '2025-01-01' }]
            : [],
        },
      };
    });
    api.post.mockImplementation(async (path: string) => {
      assigned = path.endsWith('assignments');
    });
    show();
    fireEvent.change(await screen.findByLabelText('Supervisor'), { target: { value: 'staff' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Approve PHD' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${root}/staff/staff/qualifications/draft/approve`, {})
    );
    fireEvent.change(await screen.findByLabelText('Project'), { target: { value: 'study' } });
    fireEvent.change(await screen.findByLabelText('Assignment reason'), {
      target: { value: 'Current expertise' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Assign supervisor' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        `${root}/supervisor-projects/study/assignments`,
        expect.objectContaining({
          supervisor_id: 'staff',
          proposal_version: 2,
          reason: 'Current expertise',
        })
      )
    );
    fireEvent.change(await screen.findByLabelText('Ending reason'), {
      target: { value: 'Completed' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'End assignment' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        `${root}/supervisor-projects/study/assignments/assignment/end`,
        { reason: 'Completed' }
      )
    );
  });
  it('goes past a page without a choice to the next one', async () => {
    const page = (staff: object[], next: string | null) => ({
      data: { staff, learners: [], codes: [], next_cursor: next },
    });
    api.get.mockImplementation(
      async (_path: string, { params }: { params: { cursor?: string } }) =>
        params.cursor === 'b'
          ? page([{ id: 'last', label: 'Zola' }], null)
          : page(
              params.cursor === 'a' ? [] : [{ id: 'first', label: 'Amina' }],
              params.cursor ? 'b' : 'a'
            )
    );
    show();
    const picker = await screen.findByLabelText('Supervisor');
    expect([...picker.querySelectorAll('option')].map((row) => row.textContent)).toEqual([
      'Choose…',
      'Amina',
      'Zola',
    ]);
  });

  it('shows a failure, never a short list, when the pages do not end', async () => {
    api.get.mockResolvedValue({
      data: { staff: [{ id: 'a', label: 'A' }], learners: [], codes: [], next_cursor: 'same' },
    });
    show();
    expect(await screen.findByText(/Could not load records/)).toBeTruthy();
    expect(screen.queryByLabelText('Supervisor')).toBeNull();
  });

  it('distinguishes a failed read from an empty school', async () => {
    api.get.mockRejectedValueOnce(new Error());
    show();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeEnabled();
  });
});
