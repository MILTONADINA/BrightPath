import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LevelStructuresPage from '@/pages/settings/locale-policy/LevelStructuresPage';
import SubjectVersionsPage from '@/pages/settings/locale-policy/SubjectVersionsPage';
import TenantRestrictionDialog from '@/pages/tenancy-lifecycle/TenantRestrictionDialog';
import { withSchoolVariants } from '@/tests/support/school-variants-stub';
import { mountGuarded, unloadPrevented } from './guard-test-helper';
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }) }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, action: () => Promise<unknown>) => action() }),
}));
beforeEach(() => {
  api.post.mockReset();
  api.get.mockReset().mockImplementation(withSchoolVariants((url: string) => Promise.resolve({ data: url === '/settings/locale-policy'
    ? { institution_type: 'secondary', variants: [{ id: 'variant-1', name: 'Test variant', version: '1', availability: 'available' }] }
    : { data: [], meta: { complete: true }, version: null } }),
    () => [{ id: 'variant-1', name: 'Test variant', version: '1' }]));
});
function deferred() {
  let resolve: (value: { data: { version_no: number; code: string } }) => void = () => undefined;
  const promise = new Promise<{ data: { version_no: number; code: string } }>((complete) => { resolve = complete; });
  return { promise, resolve };
}
for (const family of ['level', 'subject']) {
  it(`${family}: an older receipt cannot acknowledge or erase input typed while saving`, async () => {
    const receipt = deferred(); api.post.mockReturnValue(receipt.promise);
    mountGuarded(<QueryClientProvider client={new QueryClient()}>{family === 'level' ? <LevelStructuresPage /> : <SubjectVersionsPage />}</QueryClientProvider>);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Adopted variant' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Test variant (version 1)' }));
    fireEvent.change(screen.getByLabelText('Effective from (YYYY-MM-DD)'), { target: { value: '2026-01-01' } });
    if (family === 'level') fireEvent.change(screen.getByLabelText('Levels, one per line as CODE, Name'), { target: { value: 'G1, First' } });
    else for (const [label, value] of [['Subject code', 'MATH'], ['Subject name', 'Math'], ['Curriculum version', 'version-1']]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    fireEvent.click(screen.getByRole('button', { name: family === 'level' ? 'Save level structure' : 'Create subject' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledOnce());
    const input = screen.getByLabelText(family === 'level' ? 'Levels, one per line as CODE, Name' : 'Subject name');
    fireEvent.change(input, { target: { value: 'Newer unsent input' } });
    await act(async () => { receipt.resolve({ data: { version_no: 1, code: 'MATH' } }); });
    await screen.findByText(family === 'level' ? 'Level structure saved as version 1.' : 'Subject MATH created as version 1.');
    expect(input).toHaveValue('Newer unsent input');
    expect(unloadPrevented()).toBe(true);
  });
}
it('restriction locks every editable draft field until the submitted snapshot receives its receipt', async () => {
  const receipt = deferred(); api.post.mockReturnValue(receipt.promise); const done = vi.fn();
  mountGuarded(<TenantRestrictionDialog open mode="restrict" tenantId="tenant-1" tenantName="Test school" onClose={vi.fn()} onDone={done} />);
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Test reason' } });
  fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: 'Test school' } });
  fireEvent.click(screen.getByRole('button', { name: 'Restrict' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledOnce());
  expect(screen.getByRole('combobox', { name: 'Type' })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByLabelText(/^Effective time/)).toBeDisabled();
  expect(screen.getByLabelText(/^Reason/)).toBeDisabled();
  expect(unloadPrevented()).toBe(true); expect(done).not.toHaveBeenCalled();
  await act(async () => { receipt.resolve({ data: { version_no: 1, code: 'MATH' } }); });
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
  await waitFor(() => expect(unloadPrevented()).toBe(false));
});
