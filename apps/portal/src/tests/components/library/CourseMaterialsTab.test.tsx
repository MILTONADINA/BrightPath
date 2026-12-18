import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { ReactNode } from 'react';

interface RawMaterial {
  id: string;
  title: string;
  description?: string;
  material_type?: string;
  file_url?: string | null;
  file_size_bytes?: number;
  visibility?: string;
  courses?: { name: string } | null;
  classes?: { name: string } | null;
  created_at?: string;
}

const mocks = vi.hoisted(() => ({
  roles: new Set<string>(['teacher']),
  query: { data: undefined as RawMaterial[] | undefined, isLoading: false, isError: false },
  publish: vi.fn(),
  remove: vi.fn(),
  download: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ hasRole: (r: string) => mocks.roles.has(r) }) }));
vi.mock('@/components/lms/LmsCapabilityGate', () => ({
  LmsCapabilityGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/hooks/useCourseMaterials', () => ({
  useCourseMaterials: () => mocks.query,
  usePublishCourseMaterial: () => ({ mutate: mocks.publish, isPending: false }),
  useDeleteCourseMaterial: () => ({ mutate: mocks.remove, isPending: false }),
  useDownloadCourseMaterial: () => ({ mutate: mocks.download, isPending: false }),
}));
vi.mock('@/components/library/UploadMaterialDialog', () => ({ UploadMaterialDialog: () => null }));

import { CourseMaterialsTab } from '@/components/library/CourseMaterialsTab';

const draft: RawMaterial = {
  id: 'm1', title: 'Photosynthesis notes', material_type: 'notes', file_url: 'tenant/m1/photosynthesis.pdf',
  file_size_bytes: 2048, visibility: 'private', courses: { name: 'Biology' }, classes: { name: 'Form 2A' }, created_at: '2026-03-01T08:00:00Z',
};
const published: RawMaterial = {
  id: 'm2', title: 'Cell diagram', material_type: 'notes', file_url: 'tenant/m2/cell.png', visibility: 'students_only', created_at: '2026-03-02T08:00:00Z',
};

describe('CourseMaterialsTab', () => {
  beforeEach(() => {
    mocks.roles = new Set(['teacher']);
    mocks.query = { data: [], isLoading: false, isError: false };
    mocks.publish.mockReset();
    mocks.remove.mockReset();
    mocks.download.mockReset();
  });

  it('shows the loading text while materials load', () => {
    mocks.query = { data: undefined, isLoading: true, isError: false };
    render(<CourseMaterialsTab />);
    expect(screen.getByText('Loading materials...')).toBeInTheDocument();
  });

  it('distinguishes a failed load from an empty library', () => {
    mocks.query = { data: undefined, isLoading: false, isError: true };
    render(<CourseMaterialsTab />);
    expect(screen.getByText("Couldn't load course materials")).toBeInTheDocument();
    expect(screen.queryByText('No materials found')).toBeNull();
  });

  it('shows the empty-library message when there are no materials', () => {
    render(<CourseMaterialsTab />);
    expect(screen.getByText('No materials found')).toBeInTheDocument();
  });

  it('lists a material with class, subject and draft status, and downloads it by id and path', () => {
    mocks.query = { data: [draft], isLoading: false, isError: false };
    render(<CourseMaterialsTab />);
    const row = screen.getByRole('row', { name: /Photosynthesis notes/ });
    expect(within(row).getByText('Form 2A')).toBeInTheDocument();
    expect(within(row).getByText('Biology')).toBeInTheDocument();
    expect(within(row).getByText('Draft')).toBeInTheDocument();
    expect(within(row).getByText('2.0 KB')).toBeInTheDocument();
    fireEvent.click(within(row).getByRole('button', { name: 'Download Photosynthesis notes' }));
    expect(mocks.download).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1', filePath: 'tenant/m1/photosynthesis.pdf' }));
  });

  it('publishes a draft by toggling isPublished to true', () => {
    mocks.query = { data: [draft], isLoading: false, isError: false };
    render(<CourseMaterialsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Publish Photosynthesis notes' }));
    expect(mocks.publish).toHaveBeenCalledWith({ id: 'm1', isPublished: true });
  });

  it('deletes only after the confirmation dialog is accepted', () => {
    mocks.query = { data: [draft], isLoading: false, isError: false };
    render(<CourseMaterialsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Photosynthesis notes' }));
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(mocks.remove).toHaveBeenCalledWith({ id: 'm1', filePath: 'tenant/m1/photosynthesis.pdf' });
  });

  it('shows students only published materials and no manage controls', () => {
    mocks.roles = new Set(['student']);
    mocks.query = { data: [draft, published], isLoading: false, isError: false };
    render(<CourseMaterialsTab />);
    expect(screen.getByText('Cell diagram')).toBeInTheDocument();
    expect(screen.queryByText('Photosynthesis notes')).toBeNull();
    expect(screen.queryByRole('button', { name: /Publish|Unpublish|Delete/ })).toBeNull();
  });
});
