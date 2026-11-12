/**
 * Feature 69 (US-69.4, FR-004, FR-008) mount proof: the staff-facing route
 * page /curriculum/materials opens the media, transcript and print section
 * for ONE selected course_materials row, using that row's real server id.
 * Rendering the list spends no feature 69 request (no per-row fan-out).
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MATERIAL_ID, ORG_ID } from '@/tests/components/lms-offline/lms-offline-test-utils';
import { routeSectionGets } from '@/tests/components/lms-offline/material-offline-section-test-utils';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID, getCurrentTenantId: () => 't1', profile: { id: 'u1' }, user: { id: 'u1' } }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const OTHER_ID = '00000000-0000-4000-8000-0000000000d4';
const MATERIALS = [
  { id: MATERIAL_ID, title: 'Photosynthesis lesson', material_type: 'video', file_url: 'materials/photo.mp4', file_size_bytes: 1024, category: 'notes', visibility: 'students_only', download_count: 2, created_at: '2026-11-01T08:00:00Z' },
  { id: OTHER_ID, title: 'Cell structure notes', material_type: 'document', file_url: 'materials/cells.pdf', file_size_bytes: 2048, category: 'notes', visibility: 'draft', download_count: 0, created_at: '2026-11-02T08:00:00Z' },
];
vi.mock('@/hooks/useCourseMaterials', () => ({
  useCourseMaterials: () => ({ data: MATERIALS, isLoading: false, error: null }),
  useDownloadCourseMaterial: () => ({ mutate: vi.fn(), isPending: false }),
}));

import CourseMaterialsPage from '@/pages/curriculum/CourseMaterialsPage';

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/curriculum/materials']}>
        <CourseMaterialsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('CourseMaterialsPage feature 69 mount', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('offers a per-row entry and spends no feature 69 request before a row is chosen', () => {
    renderPage();
    expect(screen.getByRole('button', { name: 'Media and print options for Photosynthesis lesson' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Media and print options for Cell structure notes' })).toBeInTheDocument();
    expect(screen.queryByTestId('material-offline-section')).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('mounts the section once for the selected row id with the transcript control present', async () => {
    routeSectionGets(get);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Media and print options for Photosynthesis lesson' }));
    const dialog = await screen.findByRole('dialog', { name: 'Media and print options for Photosynthesis lesson' });
    expect(await within(dialog).findByRole('button', { name: 'Read the transcript' })).toBeInTheDocument();
    expect(screen.getAllByTestId('material-representations')).toHaveLength(1);
    const repUrls = get.mock.calls.map(([url]) => String(url)).filter((u) => u.endsWith('/representations'));
    expect(new Set(repUrls)).toEqual(new Set([`/lms/materials/${MATERIAL_ID}/representations`]));
    expect(repUrls.some((u) => u.includes(OTHER_ID))).toBe(false);
    expect(document.querySelector('video')).toBeNull();
  });

  it('closes the section and clears the selection', async () => {
    routeSectionGets(get);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Media and print options for Photosynthesis lesson' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('material-offline-section')).not.toBeInTheDocument();
  });
});
