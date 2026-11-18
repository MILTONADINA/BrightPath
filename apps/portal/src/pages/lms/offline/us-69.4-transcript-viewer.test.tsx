/**
 * US-69.4 / FR-004 / FR-008: the transcript route is reachable only with a
 * material id, and print stays hidden until the server authorizes it.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TranscriptViewerPage from './TranscriptViewerPage';
import { MATERIAL_ID, ORG_ID, renderWithQuery } from '@/tests/components/lms-offline/lms-offline-test-utils';
import { routeSectionGets } from '@/tests/components/lms-offline/material-offline-section-test-utils';

const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID }),
}));

function renderAt(path: string) {
  return renderWithQuery(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/student/lms/materials/:materialId/transcript" element={<TranscriptViewerPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('US-69.4 FR-004 FR-008 transcript viewer', () => {
  beforeEach(() => {
    get.mockReset();
    routeSectionGets(get, { printEnabled: false });
  });

  it('US-69.4 FR-004 mounts the transcript control for the route material id', async () => {
    renderAt(`/student/lms/materials/${MATERIAL_ID}/transcript`);
    expect(screen.getByTestId('transcript-viewer-page')).toHaveAttribute('data-material-id', MATERIAL_ID);
    expect(await screen.findByRole('button', { name: /read the transcript/i })).toBeInTheDocument();
  });

  it('FR-008 hides print when the server has not authorized it', async () => {
    renderAt(`/student/lms/materials/${MATERIAL_ID}/transcript`);
    await screen.findByTestId('material-representations');
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: /print/i })).not.toBeInTheDocument();
  });
});
