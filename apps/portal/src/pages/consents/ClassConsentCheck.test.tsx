/** Feature 83 FR-020 (J074): the consent check screen. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import ClassConsentCheck from './ClassConsentCheck';

const school = vi.hoisted(() => ({ id: 'school-1' }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => school.id }),
}));

const page = () => (
  <QueryClientProvider client={new QueryClient()}>
    <ClassConsentCheck />
  </QueryClientProvider>
);

const pick = async (label: string, option: string) => {
  await userEvent.click(await screen.findByRole('combobox', { name: label }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

describe('consent check screen', () => {
  beforeEach(() => {
    school.id = 'school-1';
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    vi.mocked(backendApi.get).mockImplementation((async (url: string) => ({
      data: url.endsWith('/purposes')
        ? { data: ['media'] }
        : { data: [{ id: 'c1', name: url.includes('school-2') ? 'Other class' : 'Grade 4 East' }], next_cursor: null },
    })) as never);
    vi.mocked(backendApi.post).mockResolvedValue({
      data: {
        data: [{ student_id: 's1', full_name: 'Amani Otieno', admission_number: 'A1', answers: [{ purpose: 'media', consented: false }] }],
        next_cursor: null,
      },
    } as never);
  });

  it('asks for the picked class and purposes and shows yes or no only', async () => {
    render(page());
    await pick('Class', 'Grade 4 East');
    await pick('Purposes (up to 10)', 'media');
    await userEvent.click(screen.getByRole('button', { name: 'Check consents' }));
    expect(await screen.findByText('Amani Otieno (A1)')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'No' })).toBeInTheDocument();
    expect(backendApi.post).toHaveBeenCalledWith('/consents/schools/school-1/class-check', {
      class_section_id: 'c1',
      purposes: ['media'],
    });
  });

  it('starts over, with the other school list only, when the school changes', async () => {
    const view = render(page());
    await pick('Class', 'Grade 4 East');
    school.id = 'school-2';
    view.rerender(page());
    await userEvent.click(await screen.findByRole('combobox', { name: 'Class' }));
    expect(await screen.findByRole('option', { name: 'Other class' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Grade 4 East' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check consents' })).toBeDisabled();
  });

  it('says so when a list cannot be read, never an empty school', async () => {
    vi.mocked(backendApi.get).mockRejectedValue(new Error('down'));
    render(page());
    expect(await screen.findByText('We could not read this. Nothing was changed.')).toBeInTheDocument();
  });
});
