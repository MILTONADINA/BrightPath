/**
 * Feature 77 FR-032: from the student menu entry to a recorded submission,
 * with no typed identifier. Only the transport is replaced. A server-projected
 * menu hides learner entries (StudentThesis.nav.test.ts), so the menu here is
 * the unprojected one.
 */
import { webcrypto } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import StudentThesis from '@/pages/student/StudentThesis';
import { ACADEMIC_ROLES } from '@/hooks/useCapabilities/roles-academic';
import { addAcademicNavItems } from '@/hooks/useRoleNavigation/nav-academic';
import type { NavItem } from '@/hooks/useRoleNavigation/types';

const PROJECT = '11111111-1111-4111-8111-111111111111';

describe('FR-032 student thesis from the menu', () => {
  it('follows the menu entry, picks the project and file, and submits', async () => {
    if (!globalThis.crypto?.subtle) vi.stubGlobal('crypto', webcrypto);
    get.mockResolvedValue({ data: { items: [{ id: PROJECT, title: 'Soil water study' }], next_cursor: null } });
    post.mockResolvedValue({ data: { id: 's1', project_id: PROJECT, version: 1, receipt_id: 'RCPT-1', created_at: '2026-12-31T00:00:00Z' } });
    const items: NavItem[] = [];
    addAcademicNavItems((item) => void items.push(item), (path) => ACADEMIC_ROLES.student.routes.includes(path));

    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <nav>{items.map((item) => <Link key={item.href} to={item.href}>{`menu ${item.href}`}</Link>)}</nav>
          <Routes><Route path="/student/thesis" element={<StudentThesis />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByRole('link', { name: 'menu /student/thesis' }));
    await userEvent.click(await screen.findByRole('combobox', { name: /research project/i }));
    await userEvent.click(screen.getByRole('option', { name: 'Soil water study' }));
    const file = new File(['bytes'], 'thesis.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'arrayBuffer', { value: () => Promise.resolve(new TextEncoder().encode('bytes').buffer) });
    await userEvent.upload(screen.getByLabelText(/thesis file/i), file);
    const submit = screen.getByRole('button', { name: /submit thesis/i });
    await waitFor(() => expect(submit).toBeEnabled());
    await userEvent.click(submit);

    expect(await screen.findByText(/RCPT-1/)).toBeInTheDocument();
    expect(post.mock.calls[0][0]).toBe(`/university/research/${PROJECT}/submissions`);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
