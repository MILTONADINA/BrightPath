import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LearnerPicker } from './LearnerPicker';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get } }));

const learner = (id: string, name: string) => ({ id, first_name: name, last_name: 'Otieno', admission_number: id });

describe('FR-048 learner picker', () => {
  it('FR-048-AC-PICKER-KEYSET searches by name and reads the next page on request', async () => {
    get.mockImplementation(async (_url: string, options: { params: { cursor?: string } }) => ({
      data: options.params.cursor
        ? { data: [learner('2', 'Brian')], total: 2, next_cursor: null }
        : { data: [learner('1', 'Amina')], total: 2, next_cursor: 'c-1' },
    }));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LearnerPicker organizationId="school" value={null} onPick={vi.fn()} disabled={false} />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('option', { name: 'Otieno, Brian (2)' })).toBeInTheDocument();
    expect(get.mock.calls[get.mock.calls.length - 1]).toEqual(['/enrolment/learners', { params: { cursor: 'c-1', limit: 50, search: undefined } }]);
    fireEvent.change(screen.getByLabelText('Find a learner'), { target: { value: 'Ami' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByRole('option', { name: 'Otieno, Amina (1)' });
    expect(get.mock.calls[get.mock.calls.length - 1]).toEqual(['/enrolment/learners', { params: { cursor: undefined, limit: 50, search: 'Ami' } }]);
  });
});
