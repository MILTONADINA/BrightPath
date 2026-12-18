import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

interface MaterialFixture {
  id: string;
  title: string;
  file_url?: string | null;
  file_size_bytes?: number | null;
  category?: string;
  visibility?: 'public' | 'students_only' | 'draft';
  download_count?: number;
  created_at: string;
}

const h = vi.hoisted(() => ({
  materials: [] as MaterialFixture[],
  isLoading: false,
  error: null as Error | null,
  download: vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useCourseMaterials', () => ({
  useCourseMaterials: () => ({ data: h.materials, isLoading: h.isLoading, error: h.error }),
  useDownloadCourseMaterial: () => ({ mutate: h.download }),
}));
vi.mock('@/components/lms-offline/sections/MaterialOfflineSection', () => ({ MaterialOfflineSection: () => null }));

import CourseMaterialsPage from '@/pages/curriculum/CourseMaterialsPage';

const statValue = (label: string) => screen.getAllByText(label)[0].parentElement?.parentElement?.textContent;

describe('CourseMaterialsPage', () => {
  beforeEach(() => {
    h.materials = [];
    h.isLoading = false;
    h.error = null;
    h.download.mockReset();
  });

  it('shows a progress indicator while materials load', () => {
    h.isLoading = true;
    render(<CourseMaterialsPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows "Failed to load" when the materials read fails', () => {
    h.error = new Error('denied');
    render(<CourseMaterialsPage />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No materials')).not.toBeInTheDocument();
  });

  it('shows the empty state when there are no materials', () => {
    render(<CourseMaterialsPage />);
    expect(screen.getByText('No materials')).toBeInTheDocument();
    expect(screen.getByText('0 files')).toBeInTheDocument();
  });

  it('summarises published, downloads and storage, lists each material, and downloads with the derived file name', () => {
    h.materials = [
      { id: 'm1', title: 'Algebra Notes', file_url: 'tenant/course/algebra.pdf', file_size_bytes: 2048, category: 'notes', visibility: 'public', download_count: 5, created_at: '2026-02-01T09:00:00Z' },
      { id: 'm2', title: 'Draft Quiz', file_url: null, file_size_bytes: 1024, category: 'assignment', visibility: 'draft', download_count: 2, created_at: '2026-02-02T09:00:00Z' },
    ];
    render(<CourseMaterialsPage />);
    expect(statValue('Total')).toBe('Total2');
    expect(statValue('Published')).toBe('Published1');
    expect(statValue('Downloads')).toBe('Downloads7');
    expect(statValue('Storage')).toBe('Storage3.0 KB');
    const row = screen.getByText('Algebra Notes').closest('tr');
    expect(row).not.toBeNull();
    expect(row).toHaveTextContent('algebra.pdf');
    expect(row).toHaveTextContent('2.0 KB');
    fireEvent.click(within(row as HTMLElement).getAllByRole('button')[0]);
    expect(h.download).toHaveBeenCalledWith({ id: 'm1', filePath: 'tenant/course/algebra.pdf', fileName: 'algebra.pdf' });
  });
});
