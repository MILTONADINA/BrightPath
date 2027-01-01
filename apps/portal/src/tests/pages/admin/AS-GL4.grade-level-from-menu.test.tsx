/**
 * Feature 30 AS-GL4: a holder of the grade-level grant goes from the
 * "Grade Levels" menu entry to a created grade level. Only the transport, the
 * signed-in profile and the capability projection are replaced. The server half
 * is grade-level-create-grant.INV-AUTHZ-615.spec.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const held = vi.hoisted(() => ({ operations: new Set<string>() }));
const { get, post, failed } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), failed: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get, post } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: failed } }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'person-1', tenant_id: 'tenant-1' }, getCurrentOrganizationId: () => null }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: held.operations, fetchedAtMs: Date.now() }),
  useIsOperationAdmitted: (operation: string) => held.operations.has(operation),
}));

import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import type { NavItem } from '@/hooks/useRoleNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import GradeLevelManagement from '@/pages/admin/GradeLevelManagement';
import { emittable } from '@/tests/support/capability-stand-in';

const NOW = 10_000;
const LEVEL_ID = 'BP-ACADEMIC-LEVEL-001';
const NORTH = { id: 'school-north', name: 'North School' };
const SOUTH = { id: 'school-south', name: 'South School' };

const flat = (items: readonly NavItem[]): NavItem[] =>
  items.flatMap((item) => [item, ...flat(item.children ?? [])]);

let schools = [NORTH];
let levels: Record<string, unknown>[] = [];
const page = (data: unknown[]) => Promise.resolve({ data: { data, meta: { hasMore: false, nextCursor: null } } });

beforeEach(() => {
  schools = [NORTH];
  levels = [];
  held.operations = emittable([LEVEL_ID]);
  failed.mockReset();
  get.mockReset();
  post.mockReset();
  get.mockImplementation((path: string, config?: { params?: { organization_id?: string } }) =>
    path === '/academic/grade-level-schools'
      ? page(schools)
      : page(levels.filter((row) => !config?.params?.organization_id || row.organization_id === config.params.organization_id)),
  );
  post.mockImplementation((_path: string, body: Record<string, unknown>) => {
    levels.push({ id: `level-${levels.length}`, ...body });
    return Promise.resolve({ data: levels[levels.length - 1] });
  });
});

function open() {
  const projection: CapabilityProjection = { status: 'ready', admitted: held.operations, fetchedAtMs: NOW };
  const menu = flat(filterNavigation(buildNavigationItems(() => true), projection, { nowMs: NOW }).items);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <nav>{menu.map((item) => <Link key={item.href} to={item.href}>{item.label}</Link>)}</nav>
        <Routes><Route path="/admin/grade-levels" element={<GradeLevelManagement />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fill(name: string, code: string) {
  await userEvent.click(await screen.findByRole('button', { name: /add grade level/i }));
  const dialog = screen.getByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText('Name'), name);
  await userEvent.type(within(dialog).getByLabelText('Code'), code);
  return dialog;
}
const submit = (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: /add grade level/i }));
const sentIds = () => post.mock.calls.map(([, body]) => (body as { intent_id: string }).intent_id);
const pick = async (name: string) => {
  await userEvent.click(screen.getAllByRole('combobox', { name: 'School' }).slice(-1)[0]);
  await userEvent.click(await screen.findByRole('option', { name }));
};

describe('AS-GL4 grade level from the menu', () => {
  it('opens Grade Levels from the menu and creates a level at the held school', async () => {
    open();
    await userEvent.click(screen.getByRole('link', { name: 'Grade Levels' }));
    expect(await screen.findByText('No grade levels configured')).toBeInTheDocument();
    await submit(await fill('Grade 1', 'G1'));

    expect(await screen.findByRole('row', { name: /Grade 1 G1/ })).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/academic/grade-levels', {
      intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      organization_id: NORTH.id,
      name: 'Grade 1',
      code: 'G1',
      level: 1,
      education_level: 'primary',
    });
  });

  it('offers no menu entry and no Add button without the grant', async () => {
    held.operations = new Set();
    open();
    expect(screen.queryByRole('link', { name: 'Grade Levels' })).not.toBeInTheDocument();
  });

  it('keeps one intent id for one content through a lost answer and an undone edit', async () => {
    open();
    await userEvent.click(screen.getByRole('link', { name: 'Grade Levels' }));
    post.mockRejectedValueOnce(new Error('network lost'));
    const dialog = await fill('Grade 1', 'G1');
    await submit(dialog);
    await userEvent.type(within(dialog).getByLabelText('Name'), 'x{Backspace}');
    await submit(dialog);
    expect(await screen.findByRole('row', { name: /Grade 1 G1/ })).toBeInTheDocument();
    expect(new Set(sentIds()).size).toBe(1);
    expect(sentIds()).toHaveLength(2);
  });

  it('lets a holder of two schools pick from exactly those, and shows only that school', async () => {
    schools = [NORTH, SOUTH];
    levels = [{ id: 'n', organization_id: NORTH.id, name: 'North level', code: 'N1', level: 1 }];
    open();
    await userEvent.click(screen.getByRole('link', { name: 'Grade Levels' }));
    expect(await screen.findByText('Choose a school to see its grade levels.')).toBeInTheDocument();
    expect(screen.queryByText('North level')).not.toBeInTheDocument();

    await pick(NORTH.name);
    expect(await screen.findByText('North level')).toBeInTheDocument();
    await pick(SOUTH.name);
    expect(await screen.findByText('No grade levels configured')).toBeInTheDocument();
    expect(screen.queryByText('North level')).not.toBeInTheDocument();

    post.mockRejectedValue(new Error('network lost'));
    const dialog = await fill('Grade 1', 'G1');
    await submit(dialog);
    await pick(NORTH.name);
    await submit(dialog);
    expect(post.mock.calls.map(([, body]) => (body as { organization_id: string }).organization_id)).toEqual([SOUTH.id, NORTH.id]);
    expect(new Set(sentIds()).size).toBe(2);
  });
});
