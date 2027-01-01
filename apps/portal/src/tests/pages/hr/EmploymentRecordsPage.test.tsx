/** Feature 17 AS-EC-AC1: the routed screen picks a person and reopens the record. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EmploymentRecordsPage from '@/pages/hr/EmploymentRecordsPage';

const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => get(...args), post: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set(['hr.employment.read']) }),
}));

const choice = {
  staff_id: 's1',
  organization_id: 'o1',
  school_name: 'Hill School',
  display_name: 'Ada Otieno',
  employment: { id: 'e1', current_version: 1, effective_from: '2026-01-05', effective_to: null, exit: null },
};

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EmploymentRecordsPage />
    </QueryClientProvider>,
  );

describe('employment records page', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('picks a person from the list and opens the record the server holds', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({
        data: url === '/hr/employment-choices' ? { data: [choice], next_cursor: null } : { data: [], meta: {} },
      }),
    );
    show();
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Staff member' }));
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Ada Otieno (Hill School)'));
    expect(await screen.findByRole('tab', { name: 'Employment' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Record employment' })).toBeNull();
  });

  it('shows a failed read as an error with a retry, never as no staff', async () => {
    get.mockRejectedValue({ response: { status: 500, data: {} } });
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/No staff records/)).toBeNull();
  });
});
