/**
 * Feature 33 AC-SCHOOL-LIST, AC-SCHOOL-PICK on the routed screen: several
 * schools are picked from the server's list and the choice travels with the
 * screen's requests.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { backendApi } from '@/lib/backend-api';
import SecurityEntryProcedures from './SecurityEntryProcedures';
import { securitySchool, withSecuritySchool } from './securitySchool';
import { keyset, ok, renderSecurityOps } from './security-ops-test-utils';

vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const get = vi.mocked(backendApi.get);
const answer = (schools: { id: string; label: string }[]) =>
  get.mockImplementation((url: string) =>
    Promise.resolve(url === '/security-ops/my-schools' ? ok({ data: schools }) : keyset([]))
  );

afterEach(() => {
  securitySchool.set(null);
  vi.clearAllMocks();
});

describe('the school picker of the security screens', () => {
  it('offers exactly the listed schools and keeps the one picked', async () => {
    answer([
      { id: 'school-a', label: 'Acacia' },
      { id: 'school-b', label: 'Baobab' },
    ]);
    renderSecurityOps(<SecurityEntryProcedures />);
    await userEvent.click(await screen.findByRole('combobox', { name: 'School' }));
    const options = within(screen.getByRole('listbox')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Acacia', 'Baobab']);
    await userEvent.click(options[1]);
    expect(securitySchool.get()).toBe('school-b');
  });

  it('takes the only school without asking', async () => {
    answer([{ id: 'school-a', label: 'Acacia' }]);
    renderSecurityOps(<SecurityEntryProcedures />);
    await vi.waitFor(() => expect(securitySchool.get()).toBe('school-a'));
    expect(screen.queryByRole('combobox', { name: 'School' })).toBeNull();
  });

  it('a failed list read says so and is not an empty list', async () => {
    get.mockImplementation((url: string) =>
      url === '/security-ops/my-schools'
        ? Promise.reject(new Error('down'))
        : Promise.resolve(keyset([]))
    );
    renderSecurityOps(<SecurityEntryProcedures />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your schools');
  });

  it('adds the school to a read and a write, and to nothing that takes none', () => {
    securitySchool.set('school-b');
    expect(
      withSecuritySchool({ url: '/security-ops/visitor-entries', params: { limit: 25 } }).params
    ).toEqual({
      limit: 25,
      school_id: 'school-b',
    });
    expect(
      withSecuritySchool({
        url: '/security-ops/entry-procedures/drafts',
        method: 'post',
        data: { reason: 'r' },
      }).data
    ).toEqual({ reason: 'r', school_id: 'school-b' });
    for (const url of [
      '/security-ops/my-schools',
      '/security-ops/incidents',
      '/security-ops/rounds',
      '/students',
    ]) {
      const config: { url: string; params?: unknown } = { url };
      expect(withSecuritySchool(config).params).toBeUndefined();
    }
  });
});
