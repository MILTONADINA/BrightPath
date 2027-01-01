/** Feature 17 CAP-PARTITION-WRITE and CAP-LINK-WRITE: what the screens offer and send. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkProposals } from '@/components/staff/employment/LinkProposals';
import { PartitionTabs } from '@/components/staff/employment/PartitionTabs';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const show = (ui: ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
const person = (staff_id: string, organization_id: string, display_name: string) => ({
  staff_id, organization_id, display_name, school_name: 'Hill', employment: null,
});

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe('partition writer', () => {
  const tabs = (writable: readonly ('contact' | 'health')[]) => (
    <PartitionTabs staffId="s1" heldPartitions={[]} writablePartitions={writable} employmentId="e1" online />
  );

  it('offers nothing without a grant', () => {
    show(tabs([]));
    expect(screen.queryByRole('button', { name: 'Record' })).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('lets a write-only holder record, never read, and keeps the intent for a lost answer', async () => {
    api.post.mockRejectedValueOnce(new Error('lost')).mockResolvedValue({ data: {} });
    show(tabs(['contact']));
    expect(screen.queryByRole('button', { name: /^read/i })).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: /phone/i }), { target: { value: '+254700000001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record' }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Record' }));
    await screen.findByText('Recorded.');
    const [first, second] = api.post.mock.calls;
    expect(first[0]).toBe('/hr/employments/e1/partitions/contact');
    expect(second[1]).toEqual(first[1]);
    expect(first[1]).toMatchObject({ phone: '+254700000001' });
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('link proposals', () => {
  const row = {
    id: 'p1', left_staff_id: 's1', right_staff_id: 's2', left_name: 'Ada', right_name: 'Ada O.',
    proof_class: 'person_confirmed', version: 3, state: 'proposed', can_confirm: true,
  };

  beforeEach(() => {
    api.get.mockImplementation((url: string) =>
      Promise.resolve({
        data: url === '/hr/employment-choices'
          ? { data: [person('s1', 'o1', 'Ada'), person('s2', 'o1', 'Ben'), person('s3', 'o2', 'Cara')], next_cursor: null }
          : { data: [row], next_cursor: null },
      }),
    );
    api.post.mockResolvedValue({ data: {} });
  });

  it('offers only the other staff of this school and confirms the version shown', async () => {
    show(<LinkProposals staffId="s1" organizationId="o1" personName="Ada" online />);
    const list = await screen.findByRole('list', { name: 'Proposed links' });
    expect(list).toHaveTextContent('Ada and Ada O.');
    expect(list).not.toHaveTextContent('s2');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /other record of ada/i }));
    const options = within(screen.getByRole('listbox')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Ben']);
    fireEvent.click(options[0]);
    fireEvent.click(within(list).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0][0]).toBe('/hr/linkage-proposals/p1/confirm');
    expect(api.post.mock.calls[0][1]).toMatchObject({ expected_version: 3 });
    expect(api.get).toHaveBeenCalledWith('/hr/schools/o1/linkage-proposals', { params: {} });
  });

  it('proposes the open record with the one picked', async () => {
    show(<LinkProposals staffId="s1" organizationId="o1" personName="Ada" online />);
    await screen.findByRole('list', { name: 'Proposed links' });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /other record of ada/i }));
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Ben'));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /how it was shown/i }));
    fireEvent.click(within(screen.getByRole('listbox')).getByText('The school’s records were compared.'));
    fireEvent.click(screen.getByRole('button', { name: 'Propose link' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0][0]).toBe('/hr/schools/o1/linkage-proposals');
    expect(api.post.mock.calls[0][1]).toMatchObject({
      left_staff_id: 's1', right_staff_id: 's2', proof_class: 'school_records_compared',
    });
    // Once answered, the same proposal sent again is a new act.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Propose link' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Propose link' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).not.toBe(api.post.mock.calls[0][1].intent_id);
  });
});
