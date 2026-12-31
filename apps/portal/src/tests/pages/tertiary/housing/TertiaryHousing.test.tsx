/** Feature 06 FR-019 (J088, J104): everything is chosen by name, nothing typed. */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TertiaryHostels from '@/pages/tertiary/housing/TertiaryHostels';
import TertiaryStays from '@/pages/tertiary/housing/TertiaryStays';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u' }, profile: { tenant_id: 't' } }),
}));

const options = {
  schools: [{ id: 's1', label: 'North College' }],
  learners: [{ id: 'e1', label: 'Amina Otieno (R1)', school_id: 's1' }],
  can_draft: true,
  can_approve: true,
};

beforeEach(() => {
  get.mockReset();
  post.mockReset().mockResolvedValue({ data: {} });
  get.mockImplementation((url: string) => {
    if (url.startsWith('/tertiary/accommodation-options'))
      return Promise.resolve({ data: options });
    if (url === '/tertiary/hostel-changes') {
      return Promise.resolve({
        data: { data: [{ id: 'c1', hostel_name: 'Baobab', summary: 'close room 7', version: 4 }] },
      });
    }
    if (url.includes('/rooms')) {
      return Promise.resolve({
        data: { data: [{ id: 'r1', room_number: '7', capacity: 1, is_available: true }] },
      });
    }
    if (url === '/tertiary/hostels?after=n1') {
      return Promise.resolve({
        data: {
          data: [{ id: 'h2', organization_id: 's1', hostel_name: 'Cedar', is_active: true }],
        },
      });
    }
    if (url === '/tertiary/hostels') {
      return Promise.resolve({
        data: {
          data: [{ id: 'h1', organization_id: 's1', hostel_name: 'Baobab', is_active: true }],
          meta: { nextCursor: 'n1' },
        },
      });
    }
    return Promise.resolve({
      data: {
        data: [
          {
            id: 'a1',
            status: 'allocated',
            awaiting_approval: true,
            version: 0,
            learner_name: 'Juma Ali',
            hostel_name: 'Baobab',
            room_number: '7',
          },
        ],
      },
    });
  });
});

describe('FR-019 hostel stays screen', () => {
  it('records a draft stay from names and approves another', async () => {
    const user = userEvent.setup();
    render(<TertiaryStays />);
    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(post).toHaveBeenCalledWith('/tertiary/hostel-allocations/a1/approve', { version: 0 });

    await user.click(screen.getByRole('combobox', { name: /Learner/ }));
    await user.click(await screen.findByRole('option', { name: 'Amina Otieno (R1)' }));
    await user.click(screen.getByRole('button', { name: 'More hostels' }));
    await user.click(screen.getByRole('combobox', { name: /Hostel/ }));
    expect(await screen.findByRole('option', { name: 'Cedar' })).toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: 'Baobab' }));
    await user.click(screen.getByRole('combobox', { name: /Room/ }));
    await user.click(await screen.findByRole('option', { name: 'Room 7' }));
    await user.type(screen.getByLabelText('Bed label'), 'A');
    await user.type(screen.getByLabelText('First day'), '2027-01-10');
    await user.type(screen.getByLabelText('Last day'), '2027-03-10');
    await user.click(screen.getByRole('button', { name: 'Save draft stay' }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tertiary/hostel-allocations', {
        room_id: 'r1',
        bed_number: 'A',
        student_program_enrollment_id: 'e1',
        stay_starts_on: '2027-01-10',
        stay_ends_on: '2027-03-10',
      })
    );
  });
});

describe('FR-019 hostels screen', () => {
  it('proposes a change to an approved hostel and decides a waiting one', async () => {
    const user = userEvent.setup();
    render(<TertiaryHostels />);
    await user.click(await screen.findByRole('button', { name: 'Close hostel' }));
    expect(post).toHaveBeenCalledWith('/tertiary/hostels/h1/changes', { kind: 'retire' });
    await user.click(await screen.findByRole('button', { name: 'Approve change' }));
    expect(post).toHaveBeenCalledWith('/tertiary/hostel-changes/c1/approve', { version: 4 });
  });
});
