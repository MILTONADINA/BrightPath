import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import SubjectOptions from './SubjectOptions';

const late: (() => void)[] = [];
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn((url: string) => {
      const query = new URLSearchParams(url.split('?')[1]);
      const school = query.get('organizationId');
      const page = (data: object[]) => ({ data: { data, meta: { nextCursor: null } } });
      if (query.get('kind') === 'schools')
        return Promise.resolve(
          page([
            { id: 'one', name: 'School one' },
            { id: 'two', name: 'School two' },
          ])
        );
      const answer = page([{ id: `${school}-learner`, name: `Learner of ${school}` }]);
      return school === 'one'
        ? new Promise((resolve) => late.push(() => resolve(answer)))
        : Promise.resolve(answer);
    }),
    post: vi.fn(),
  },
}));

it('J081-AC8 never shows a page of another school after the school changed', async () => {
  render(
    <MemoryRouter initialEntries={['/academic/subject-selections']}>
      <SubjectOptions />
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByRole('button', { name: 'School one' }));
  fireEvent.click(screen.getByRole('button', { name: 'School two' }));
  expect(await screen.findByRole('button', { name: 'Learner of two' })).toBeInTheDocument();
  await act(async () => late.forEach((answer) => answer()));
  expect(screen.queryByText('Learner of one')).not.toBeInTheDocument();
});
