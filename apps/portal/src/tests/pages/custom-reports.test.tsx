import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({
  fetchReportFields: vi.fn(),
  fetchSavedReports: vi.fn(),
  saveReport: vi.fn(),
  runReport: vi.fn(),
}));
vi.mock('@/lib/api/custom-reports', () => api);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { organization_id: 'school-1' } }),
}));

import Page from '@/pages/custom-reports/SchoolCustomReports';

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page />
    </QueryClientProvider>
  );

describe('school custom reports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchReportFields.mockResolvedValue([
      { key: 'departments.name', dataset: 'departments', label: 'Department' },
    ]);
    api.fetchSavedReports.mockResolvedValue({
      items: [{ id: 'r1', name: 'Mine', dataset: 'departments', fields: [], status_filter: null }],
      next_cursor: null,
    });
    api.runReport.mockResolvedValue({
      columns: ['Department'],
      rows: [{ id: 'd1', values: ['Science'] }],
      next_cursor: null,
    });
  });

  it('keeps one intent for one content through a lost answer and an undone edit', async () => {
    api.saveReport.mockRejectedValue(new Error('lost'));
    const user = userEvent.setup();
    show();
    await user.type(await screen.findByLabelText('Report name'), 'List');
    await user.click(screen.getByRole('combobox', { name: 'Records' }));
    await user.click(await screen.findByRole('option', { name: 'Departments' }));
    await user.click(screen.getByRole('checkbox', { name: 'Department' }));
    const button = screen.getByRole('button', { name: 'Save report' });
    const send = async (times: number) => {
      await waitFor(() => expect(button).toBeEnabled());
      await user.click(button);
      await waitFor(() => expect(api.saveReport).toHaveBeenCalledTimes(times));
    };
    await send(1);
    await user.type(screen.getByLabelText('Report name'), 's');
    await send(2);
    await user.type(screen.getByLabelText('Report name'), '{Backspace}');
    await send(3);
    const [first, edited, undone] = api.saveReport.mock.calls.map(([intent]) => intent);
    expect(edited).not.toBe(first);
    expect(undone).toBe(first);
  });

  it('runs a saved report only when asked', async () => {
    show();
    const run = await screen.findByRole('button', { name: 'Run Mine' });
    expect(api.runReport).not.toHaveBeenCalled();
    await userEvent.click(run);
    expect(await screen.findByText('Science')).toBeInTheDocument();
    expect(api.runReport).toHaveBeenCalledTimes(1);
  });
});
