import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backendApi';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import SubjectOptions from './SubjectOptions';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(async (url: string) => {
      const kind = new URLSearchParams(url.split('?')[1]).get('kind');
      const rows = {
        schools: [{ id: 'school', name: 'School' }],
        students: [{ id: 'learner', name: 'Learner' }],
        groups: [
          {
            id: 'group',
            name: 'Languages',
            version: 1,
            subjects: ['French'],
            minimum: 1,
            maximum: 1,
            prerequisites: [],
            exclusions: [],
          },
        ],
      };
      const data = rows[kind as keyof typeof rows] ?? [];
      return { data: { data, meta: { nextCursor: null } } };
    }),
    post: vi.fn(async () => ({ data: { id: 'selection' } })),
  },
}));
it('AC1 binds both staff menus and registers the named learner without typing IDs', async () => {
  expect(NAV_OPERATION_BINDINGS['/academic/options']).toBe('BP-ACADEMIC-SUBJECT-001');
  expect(NAV_OPERATION_BINDINGS['/academic/selections']).toBe('BP-ENROLMENT-CREATE-001');
  render(
    <MemoryRouter initialEntries={['/academic/selections']}>
      <SubjectOptions />
    </MemoryRouter>
  );
  for (const name of ['School', 'Learner', 'Languages'])
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(name) }));
  fireEvent.click(await screen.findByRole('checkbox', { name: 'French' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm selection' }));
  await waitFor(() =>
    expect(backendApi.post).toHaveBeenCalledWith(
      '/subject-options/select',
      {
        id: expect.any(String),
        organizationId: 'school',
        studentId: 'learner',
        groupId: 'group',
        subjects: ['French'],
        intent_id: expect.any(String),
      },
      { headers: { 'Idempotency-Key': expect.any(String) } }
    )
  );
});
