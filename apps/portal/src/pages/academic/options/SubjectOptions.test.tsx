import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backendApi';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import SubjectOptions from './SubjectOptions';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import type { NavItem } from '@/hooks/useRoleNavigation/types';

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
            subjectNames: ['French language'],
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
it('AC2 opens the linked menu only in development and proposes the code', async () => {
  const items: NavItem[] = [];
  addBoundScreenNavItems(item => items.push(item), () => true);
  const menu = (mode: string, ids: string[]) => filterNavigation(items, {
    status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now(),
  }, { mode }).items.filter(item => item.label === 'My subject choices');
  const ids = ['academic.options.mine'];
  expect(menu('production', ids)).toEqual([]);
  expect(menu('development', [])).toEqual([]);
  const choices = menu('development', ids);
  expect(choices).toHaveLength(1);
  render(<MemoryRouter initialEntries={[choices[0].href]}><SubjectOptions /></MemoryRouter>);
  for (const name of ['School', 'Learner', 'Languages'])
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(name) }));
  fireEvent.click(await screen.findByRole('checkbox', { name: 'French language (French)' }));
  const submit = screen.getByRole('button', { name: 'Submit for confirmation' });
  fireEvent.click(submit);
  fireEvent.click(submit);
  expect(backendApi.post).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(backendApi.post).toHaveBeenCalledWith('/subject-options/propose',
    expect.objectContaining({ subjects: ['French'], studentId: 'learner', groupId: 'group' }),
    expect.any(Object)));
});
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
  fireEvent.click(await screen.findByRole('checkbox', { name: 'French language (French)' }));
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
