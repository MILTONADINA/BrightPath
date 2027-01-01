import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LevelStructuresPage from '@/pages/settings/locale-policy/LevelStructuresPage';
import SubjectVersionsPage from '@/pages/settings/locale-policy/SubjectVersionsPage';
import { withSchoolVariants } from '@/tests/support/school-variants-stub';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }) }));
beforeEach(() => {
  api.get.mockReset().mockImplementation(withSchoolVariants((url: string) => Promise.resolve({ data: url === '/settings/locale-policy'
    ? { institution_type: 'secondary', variants: [{ id: 'variant-1', name: 'Test variant', version: '1', availability: 'available' }] }
    : { data: [], meta: { complete: true }, version: null } }),
    () => [{ id: 'variant-1', name: 'Test variant', version: '1' }]));
  api.post.mockReset().mockRejectedValueOnce({ response: { data: { error: { code: 'VALIDATION.FAILED' } } } })
    .mockResolvedValueOnce({ data: { version_no: 1, code: 'MATH' } });
});
for (const family of ['level', 'subject']) {
  it(`${family}: refusal preserves full draft, navigation waits, receipt releases`, async () => {
    mountGuarded(<QueryClientProvider client={new QueryClient()}>{family === 'level' ? <LevelStructuresPage /> : <SubjectVersionsPage />}</QueryClientProvider>);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Adopted variant' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Test variant (version 1)' }));
    fireEvent.change(screen.getByLabelText('Effective from (YYYY-MM-DD)'), { target: { value: '2026-01-01' } });
    if (family === 'level') fireEvent.change(screen.getByLabelText('Levels, one per line as CODE, Name'), { target: { value: 'G1, Grade one' } });
    else {
      fireEvent.change(screen.getByLabelText('Subject code'), { target: { value: 'MATH' } });
      fireEvent.change(screen.getByLabelText('Subject name'), { target: { value: 'Mathematics' } });
      fireEvent.change(screen.getByLabelText('Curriculum version'), { target: { value: 'version-1' } });
    }
    expect(unloadPrevented()).toBe(true);
    const submit = () => fireEvent.click(screen.getByRole('button', { name: family === 'level' ? 'Save level structure' : 'Create subject' }));
    submit();
    await screen.findByText(family === 'level' ? 'The level structure was not saved. Check the values and try again.' : 'The subject was not created. Check the values and try again.');
    leaveEditor();
    fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
    expect(screen.getByLabelText('Effective from (YYYY-MM-DD)')).toHaveValue('2026-01-01');
    expect(unloadPrevented()).toBe(true);
    submit();
    await screen.findByText(family === 'level' ? 'Level structure saved as version 1.' : 'Subject MATH created as version 1.');
    expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    await waitFor(() => expect(unloadPrevented()).toBe(false));
    leaveEditor(); expect(await screen.findByText('Destination')).toBeInTheDocument();
  });
}
