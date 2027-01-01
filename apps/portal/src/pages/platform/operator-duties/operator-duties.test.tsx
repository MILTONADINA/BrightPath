import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WorkflowEvaluation from './WorkflowEvaluation';
import WorkflowRecords from './WorkflowRecords';
import OperationSignals from './OperationSignals';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const page = (data: unknown[]) => ({
  data: { success: true, data: { data, meta: { hasMore: false, nextCursor: null } } },
});
const answers: Record<string, (params: Record<string, string>) => unknown> = {
  '/workflow-contract/schools': () =>
    page([
      { organization_id: 's1', school_name: 'First', tenant_name: 'T' },
      { organization_id: 's2', school_name: 'Second', tenant_name: 'T' },
    ]),
  '/workflow-contract/subjects': () => page([{ transition_id: 'a.publish' }]),
  '/workflow-contract/admissions': (params) =>
    page([
      {
        id: params.organization_id,
        declaration_id: `of-${params.organization_id}`,
        verdict: 'refused',
        reachability_reason: 'declaration_refused',
        created_at: '2026-12-01T00:00:00Z',
      },
    ]),
  '/workflow-contract/transition-records': () => page([]),
  '/ops/signals': () => ({
    data: {
      success: true,
      data: { signals: [], refused_total: 0, budget_config_status: 'provisional' },
    },
  }),
};

const pick = async (label: string, option: RegExp | string) => {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  await userEvent.click(
    within(await screen.findByRole('listbox')).getByRole('option', { name: option })
  );
};

beforeEach(() => {
  api.get
    .mockReset()
    .mockImplementation((path: string, config?: { params?: Record<string, string> }) =>
      Promise.resolve(answers[path](config?.params ?? {}))
    );
  api.post.mockReset();
});

describe('operator duty screens', () => {
  it('keeps one intent for a school and transition through a lost answer and an undone pick, and shows only the picked school', async () => {
    api.post.mockRejectedValueOnce(new Error('lost')).mockResolvedValue({});
    render(<WorkflowEvaluation />);
    await screen.findByRole('combobox', { name: 'School' });
    await pick('School', /First/);
    await screen.findByText('of-s1');
    await pick('Published transition', 'a.publish');
    await userEvent.click(screen.getByRole('button', { name: 'Evaluate' }));
    await screen.findByText(/could not be confirmed/);
    await pick('School', /Second/);
    await screen.findByText('of-s2');
    expect(screen.queryByText('of-s1')).toBeNull();
    await pick('School', /First/);
    await pick('Published transition', 'a.publish');
    await userEvent.click(screen.getByRole('button', { name: 'Evaluate' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const [first, second] = api.post.mock.calls.map((call) => call[1]);
    expect(second).toEqual(first);
    expect(first).toMatchObject({ organization_id: 's1', subject_transition_id: 'a.publish' });
  });

  it('reads the records of a picked school and says when there are none', async () => {
    render(<WorkflowRecords />);
    await screen.findByRole('combobox', { name: 'School' });
    await pick('School', /First/);
    await screen.findByText('No transition is recorded for this school.');
  });

  it('says a refusal plainly on the signal snapshot', async () => {
    api.get.mockRejectedValue({ isAxiosError: true, response: { status: 403 } });
    render(<OperationSignals />);
    await screen.findByText(/does not hold this operator duty/);
  });
});
