import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import SubjectDesignationPage from './SubjectDesignationPage';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({getCurrentOrganizationId: () => 'school'}) }));
vi.mock('@/lib/api/backend-api-client', () => ({backendApi: {
  get: async () => ({data: {data: [{id: 'draft', subject_code: 'MATH', published_version: null, is_core: true}], meta: {nextCursor: null}, subjects: []}}), post,
}}));

it('J115 opens for the holder or publisher and publishes a listed draft', async () => {
  const path = '/admin/core-subjects';
  for (const operation of ['academic.subject.write', 'academic.subject.read', 'academic.subject_catalogue.draft_list']) {
    const menu = vi.fn();
    addBoundScreenNavItems(menu, href => opensRoute(href, NAV_OPERATION_BINDINGS[href], new Set([operation])));
    expect(menu).toHaveBeenCalledWith(expect.objectContaining({href: path}));
  }
  expect(opensRoute(path, NAV_OPERATION_BINDINGS[path], new Set(['admin']))).toBe(false);
  render(<QueryClientProvider client={new QueryClient()}><SubjectDesignationPage /></QueryClientProvider>);
  expect(await screen.findByText(/Add active subjects/)).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', {name: 'Publish'}));
  await waitFor(() => expect(post).toHaveBeenCalledWith('/subject-catalogue/drafts/draft/publish',
    {organization_id: 'school'}, {headers: {'Idempotency-Key': expect.any(String)}}));
});
