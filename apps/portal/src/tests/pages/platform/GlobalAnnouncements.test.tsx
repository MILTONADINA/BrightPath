import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { addDays, format, subDays } from 'date-fns';
import type { Announcement } from '@/hooks/useAnnouncements';

type FormData = { title: string; message: string; priority: 'low' | 'medium' | 'high'; is_published: boolean };
type MutateOptions = { onSuccess?: () => void };

const state = vi.hoisted(() => ({
  announcements: [] as Announcement[],
  isLoading: false,
  isCreating: false,
  isUpdating: false,
  createAnnouncement: vi.fn<(data: FormData, options?: MutateOptions) => void>(),
  updateAnnouncement: vi.fn<(args: { id: string; data: FormData }, options?: MutateOptions) => void>(),
  deleteAnnouncement: vi.fn<(id: string) => void>(),
  toastError: vi.fn<(message: string) => void>(),
}));

vi.mock('@/hooks/useAnnouncements', () => ({
  useAnnouncements: () => ({
    announcements: state.announcements,
    isLoading: state.isLoading,
    error: null,
    createAnnouncement: state.createAnnouncement,
    updateAnnouncement: state.updateAnnouncement,
    deleteAnnouncement: state.deleteAnnouncement,
    isCreating: state.isCreating,
    isUpdating: state.isUpdating,
  }),
}));

vi.mock('sonner', () => ({ toast: { error: state.toastError, success: vi.fn() } }));

import GlobalAnnouncements from '@/pages/platform/GlobalAnnouncements';

const now = new Date();
const live: Announcement = {
  id: 'a-1',
  title: 'Exam week',
  content: 'Exams start Monday',
  priority: 'normal',
  is_published: true,
  publish_at: subDays(now, 2).toISOString(),
  expires_at: addDays(now, 5).toISOString(),
  created_at: subDays(now, 3).toISOString(),
  updated_at: subDays(now, 3).toISOString(),
};
const scheduled: Announcement = {
  id: 'a-2',
  title: 'Holiday notice',
  content: 'School closed',
  priority: 'high',
  is_published: true,
  publish_at: addDays(now, 10).toISOString(),
  created_at: now.toISOString(),
  updated_at: now.toISOString(),
};

function rowFor(title: string) {
  const row = screen.getByText(title).closest('tr');
  if (!row) throw new Error(`no row for ${title}`);
  return row;
}

function fillForm(title: string, message: string) {
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByPlaceholderText('Enter announcement title'), { target: { value: title } });
  fireEvent.change(within(dialog).getByPlaceholderText('Enter announcement message'), { target: { value: message } });
}

beforeEach(() => {
  state.announcements = [live, scheduled];
  state.isLoading = false;
  state.isCreating = false;
  state.isUpdating = false;
  state.createAnnouncement.mockReset();
  state.updateAnnouncement.mockReset();
  state.deleteAnnouncement.mockReset();
  state.toastError.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GlobalAnnouncements', () => {
  it('shows a progress indicator and no table while announcements load', () => {
    state.isLoading = true;
    render(<GlobalAnnouncements />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows the empty state when there are no announcements', () => {
    state.announcements = [];
    render(<GlobalAnnouncements />);
    expect(screen.getByText('No announcements found. Create one to get started.')).toBeInTheDocument();
  });

  it('lists each announcement with priority, live/inactive status and date range', () => {
    render(<GlobalAnnouncements />);
    const liveRow = rowFor('Exam week');
    expect(within(liveRow).getByText('normal')).toBeInTheDocument();
    expect(within(liveRow).getByText('Active')).toBeInTheDocument();
    expect(within(liveRow).getByText(`From: ${format(new Date(live.publish_at), 'PP')}`)).toBeInTheDocument();
    expect(within(liveRow).getByText(`To: ${format(new Date(live.expires_at ?? ''), 'PP')}`)).toBeInTheDocument();

    const futureRow = rowFor('Holiday notice');
    expect(within(futureRow).getByText('high')).toBeInTheDocument();
    expect(within(futureRow).getByText('Inactive')).toBeInTheDocument();
    expect(within(futureRow).queryByText(/^To:/)).toBeNull();
  });

  it('refuses to save an announcement without title and message', () => {
    render(<GlobalAnnouncements />);
    fireEvent.click(screen.getByRole('button', { name: /new announcement/i }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Create Announcement' })).getByRole('button', { name: 'Save' }));
    expect(state.toastError).toHaveBeenCalledWith('Title and message are required');
    expect(state.createAnnouncement).not.toHaveBeenCalled();
  });

  it('creates an announcement with the typed fields and chosen priority, then closes on success', async () => {
    render(<GlobalAnnouncements />);
    fireEvent.click(screen.getByRole('button', { name: /new announcement/i }));
    fillForm('Fees reminder', 'Term 2 fees due Friday');
    fireEvent.mouseDown(within(screen.getByRole('dialog')).getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'High' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }));

    expect(state.createAnnouncement).toHaveBeenCalledTimes(1);
    const [data, options] = state.createAnnouncement.mock.calls[0];
    expect(data).toEqual({ title: 'Fees reminder', message: 'Term 2 fees due Friday', priority: 'high', is_published: true });
    expect(state.updateAnnouncement).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    options?.onSuccess?.();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('edits an announcement: prefills its content, maps "normal" to Medium and updates by id', async () => {
    render(<GlobalAnnouncements />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Exam week' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Announcement' });
    expect(within(dialog).getByPlaceholderText('Enter announcement title')).toHaveValue('Exam week');
    expect(within(dialog).getByPlaceholderText('Enter announcement message')).toHaveValue('Exams start Monday');
    expect(within(dialog).getByRole('combobox')).toHaveTextContent('Medium');

    fillForm('Exam week (updated)', 'Exams start Tuesday');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(state.createAnnouncement).not.toHaveBeenCalled();
    expect(state.updateAnnouncement).toHaveBeenCalledTimes(1);
    expect(state.updateAnnouncement.mock.calls[0][0]).toEqual({
      id: 'a-1',
      data: { title: 'Exam week (updated)', message: 'Exams start Tuesday', priority: 'medium', is_published: true },
    });
  });

  it('disables Save and shows progress while a save is in flight', () => {
    state.isCreating = true;
    render(<GlobalAnnouncements />);
    fireEvent.click(screen.getByRole('button', { name: /new announcement/i }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: /saving/i })).toBeDisabled();
  });

  it('deletes nothing when the confirmation is declined', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<GlobalAnnouncements />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Exam week' }));
    expect(confirm).toHaveBeenCalledWith('Are you sure you want to delete this announcement?');
    expect(state.deleteAnnouncement).not.toHaveBeenCalled();
  });

  it('deletes exactly the chosen announcement once confirmed', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<GlobalAnnouncements />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Holiday notice' }));
    expect(state.deleteAnnouncement).toHaveBeenCalledTimes(1);
    expect(state.deleteAnnouncement).toHaveBeenCalledWith('a-2');
  });
});
