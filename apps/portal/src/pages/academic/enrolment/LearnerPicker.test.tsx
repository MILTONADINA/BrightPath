import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LearnerPicker } from './LearnerPicker';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));

const learner = (id: string, name: string) => ({ id, first_name: name, last_name: 'Otieno', admission_number: id });

describe('FR-048 learner picker', () => {
  it('FR-048-AC-PICKER-KEYSET searches by name and reads the next page on request', async () => {
    get.mockImplementation(async (_url: string, options: { params: { cursor?: string } }) => ({
      data: options.params.cursor
        ? { items: [learner('2', 'Brian')], next_cursor: null }
        : { items: [learner('1', 'Amina')], next_cursor: 'c-1' },
    }));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LearnerPicker organizationId="school" value={null} onPick={vi.fn()} disabled={false} />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Show more matching learners' }));
    expect(await screen.findByRole('option', { name: 'Otieno, Brian (2)' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Find a learner'), { target: { value: 'Ami' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByRole('option', { name: 'Otieno, Amina (1)' });
    expect(get.mock.calls[get.mock.calls.length - 1]).toEqual(['/students/picker', { params: { limit: 50, search: 'Ami' } }]);
  });
});
