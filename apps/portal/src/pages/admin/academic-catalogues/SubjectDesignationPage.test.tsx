import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import SubjectDesignationPage from './SubjectDesignationPage';

const post = vi.hoisted(() => vi.fn());
const get = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({getCurrentOrganizationId: () => 'school'}) }));
vi.mock('@/lib/api/backend-api-client', () => ({backendApi: {
  get, post,
}}));

it('J115 opens for the holder or publisher and publishes a listed draft', async () => {
  get.mockResolvedValue({data: {data: [{id: 'draft', subject_code: 'MATH', published_version: null, is_core: true}], meta: {nextCursor: null}, subjects: []}});
  const path = '/admin/core-subjects';
  for (const operation of ['academic.subject.write', 'academic.subject.read', 'academic.subject_catalogue.draft_list']) {
    const menu = vi.fn();
    addBoundScreenNavItems(menu, href => opensRoute(href, NAV_OPERATION_BINDINGS[href], new Set([operation])));
    expect(menu).toHaveBeenCalledWith(expect.objectContaining({href: path}));
  }
  expect(opensRoute(path, NAV_OPERATION_BINDINGS[path], new Set(['admin']))).toBe(false);
  render(<QueryClientProvider client={new QueryClient()}><SubjectDesignationPage /></QueryClientProvider>);
  expect(await screen.findByText(/Add active subjects/)).toBeTruthy();
  post.mockRejectedValueOnce(new Error('Lost answer'));
  const button = await screen.findByRole('button', {name: 'Publish'});
  fireEvent.click(button);
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
  await waitFor(() => expect(post).toHaveBeenCalledWith('/subject-catalogue/drafts/draft/publish',
    {organization_id: 'school'}, {headers: {'Idempotency-Key': expect.any(String)}}));
});

it('J115 keeps the draft key across a lost answer, changes it on edits and clears it on success', async () => {
  post.mockClear();
  get.mockResolvedValue({data: {data: [], meta: {nextCursor: null}, subjects: [{code:'MATH', name:'Mathematics'}]}});
  render(<QueryClientProvider client={new QueryClient()}><SubjectDesignationPage /></QueryClientProvider>);
  await screen.findByText(/No drafts yet/);
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(await screen.findByRole('option', {name:'Mathematics'}));
  const save = screen.getByRole('button', {name:'Save draft'});
  const reason = screen.getByLabelText('Reason');
  for (const count of [1, 2, 3, 4]) {
    if (count < 3) post.mockRejectedValueOnce(new Error('Lost answer'));
    fireEvent.change(reason, {target:{value: count < 3 ? 'First' : 'Changed'}});
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(count));
    if (count >= 3) await waitFor(() => expect(reason).toHaveValue(''));
  }
  const keys = post.mock.calls.map(call => call[2].headers['Idempotency-Key']);
  expect(keys[0]).toBe(keys[1]);
  expect(keys[1]).not.toBe(keys[2]);
  expect(keys[2]).not.toBe(keys[3]);
  expect(post.mock.calls[0][1]).toEqual({organization_id:'school', subject_code:'MATH', is_core:true, base_version:0, reason:'First'});
});
