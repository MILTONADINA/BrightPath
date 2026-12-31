/**
 * Feature 30 AS-GL4: a new school founder goes from the "Grade Levels" menu
 * entry to a created grade level. The founder's ids are read from the backend
 * sign-up writer; only the transport and the signed-in profile are replaced.
 * The server half is AS-FS1 (founder-setup-grants.AS-FS.spec.ts).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'founder-1', tenant_id: 'tenant-1' } }),
}));

import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import type { NavItem } from '@/hooks/useRoleNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import GradeLevelManagement from '@/pages/admin/GradeLevelManagement';
import { emittable } from '@/tests/support/capability-stand-in';

const NOW = 10_000;

function founderIds(): string[] {
  const source = readFileSync(
    resolve(__dirname, '../../../../../../backend/src/school-signup/school-signup-setup-grants.helper.ts'),
    'utf8',
  );
  const list = /FOUNDER_SETUP_CAPABILITIES = \[([^\]]*)\]/.exec(source)?.[1] ?? '';
  return [...list.matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

const flat = (items: readonly NavItem[]): NavItem[] =>
  items.flatMap((item) => [item, ...flat(item.children ?? [])]);

describe('AS-GL4 founder grade level from the menu', () => {
  it('opens Grade Levels from the menu and creates the first grade level', async () => {
    const rows: Record<string, unknown>[] = [];
    get.mockImplementation(() =>
      Promise.resolve({ data: { data: [...rows], meta: { hasMore: false, nextCursor: null } } }),
    );
    post.mockImplementation((path: string, body: Record<string, unknown>) => {
      if (path !== '/academic/grade-levels') return Promise.resolve({ data: {} });
      rows.push({ id: 'level-1', ...body });
      return Promise.resolve({ data: rows[0] });
    });

    const founder: CapabilityProjection = { status: 'ready', admitted: emittable(founderIds()), fetchedAtMs: NOW };
    const menu = flat(filterNavigation(buildNavigationItems(() => true), founder, { nowMs: NOW }).items);

    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <nav>{menu.map((item) => <Link key={item.href} to={item.href}>{item.label}</Link>)}</nav>
          <Routes><Route path="/admin/grade-levels" element={<GradeLevelManagement />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByRole('link', { name: 'Grade Levels' }));
    expect(await screen.findByText('No grade levels configured')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /add grade level/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Grade 1');
    await userEvent.type(within(dialog).getByLabelText('Code'), 'G1');
    await userEvent.click(within(dialog).getByRole('button', { name: /add grade level/i }));

    expect(await screen.findByRole('row', { name: /Grade 1 G1/ })).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/academic/grade-levels', {
      name: 'Grade 1',
      code: 'G1',
      level: 1,
      education_level: 'primary',
    });
  });
});
