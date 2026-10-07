/**
 * F0078 — course materials view model.
 *
 * `GET /lms/materials/detailed` returns material_type / file_size_bytes /
 * file_url / visibility. The table used to read file_type / file_size /
 * file_path / is_published, so the first real record threw. Every field is
 * mapped explicitly here.
 */
import { describe, it, expect } from 'vitest';
import {
  formatFileSize,
  materialIcon,
  toCourseMaterialView,
  toMaterialTypeKey,
  NOT_AVAILABLE,
} from '@/components/library/courseMaterialView';

/** Exactly the shape LmsMaterialsQueryService.listDetailed emits. */
const backendRow = {
  id: 'F0078-material-1',
  tenant_id: 't1',
  organization_id: 'o1',
  course_id: 'c1',
  subject_id: null,
  class_id: 'cls1',
  material_type: 'document' as const,
  title: 'F0078 Algebra Notes',
  description: 'F0078 chapter one',
  // INV-STORAGE-006: the backend sends has_file and never the stored key.
  file_url: null,
  has_file: true,
  external_url: null,
  file_size_bytes: 2 * 1024 * 1024,
  duration_seconds: null,
  uploaded_by: 'u1',
  visibility: 'students_only' as const,
  display_order: 1,
  created_at: '2026-02-03T10:00:00.000Z',
  updated_at: '2026-02-03T10:00:00.000Z',
  courses: { name: 'F0078 Mathematics', code: 'MATH-1' },
};

describe('toCourseMaterialView (F0078)', () => {
  it('maps material_type, file_size_bytes, has_file and visibility explicitly', () => {
    const view = toCourseMaterialView(backendRow);

    expect(view.materialType).toBe('document');
    expect(view.typeLabel).toBe('Document');
    expect(view.sizeLabel).toBe('2.00 MB');
    expect(view.hasFile).toBe(true);
    expect(view.fileName).toBe('F0078 Algebra Notes');
    expect(Object.values(view)).not.toContain('tenants/t1/materials/f0078-algebra.pdf');
    expect(view.isPublished).toBe(true);
    expect(view.courseName).toBe('F0078 Mathematics');
    expect(view.createdAt?.toISOString()).toBe('2026-02-03T10:00:00.000Z');
  });

  it("treats visibility 'draft' as unpublished", () => {
    const view = toCourseMaterialView({ ...backendRow, visibility: 'draft' });
    expect(view.isPublished).toBe(false);
  });

  it('does not treat an unrecognised visibility as published', () => {
    // Fail closed: only the known published values light up the badge.
    const view = toCourseMaterialView({
      ...backendRow,
      visibility: 'archived' as unknown as 'draft',
    });
    expect(view.isPublished).toBe(false);
  });

  it('keeps a link-only material and reports it has no stored file', () => {
    const view = toCourseMaterialView({
      ...backendRow,
      material_type: 'link',
      file_url: null,
      has_file: false,
      external_url: 'https://example.org/f0078',
      file_size_bytes: null,
    });

    expect(view.hasFile).toBe(false);
    expect(view.externalUrl).toBe('https://example.org/f0078');
    expect(view.typeLabel).toBe('Link');
    // A missing byte count must not render as a real size.
    expect(view.sizeLabel).toBe(NOT_AVAILABLE);
    expect(view.fileName).toBe('F0078 Algebra Notes');
  });

  it('builds a search haystack from title, description and course name', () => {
    const view = toCourseMaterialView(backendRow);
    expect(view.searchText).toContain('f0078 algebra notes');
    expect(view.searchText).toContain('f0078 mathematics');
    expect(view.searchText).toContain('chapter one');
  });

  it('maps an unparseable created_at to null instead of an Invalid Date', () => {
    const view = toCourseMaterialView({ ...backendRow, created_at: 'not-a-date' });
    expect(view.createdAt).toBeNull();
  });
});

describe('formatFileSize (F0078)', () => {
  it('returns the not-available placeholder for a missing byte count', () => {
    expect(formatFileSize(null)).toBe(NOT_AVAILABLE);
    expect(formatFileSize(undefined)).toBe(NOT_AVAILABLE);
  });

  it('formats real byte counts', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.00 MB');
  });
});

describe('toMaterialTypeKey / materialIcon (F0078)', () => {
  it('normalises a known material_type and falls back to other', () => {
    expect(toMaterialTypeKey('video')).toBe('video');
    expect(toMaterialTypeKey('VIDEO')).toBe('video');
    expect(toMaterialTypeKey('past_paper')).toBe('other');
    expect(toMaterialTypeKey(null)).toBe('other');
  });

  it('derives the icon from the stored file extension when there is one', () => {
    expect(materialIcon('document', 'a/b/notes.docx')).toBe('📝');
    expect(materialIcon('document', 'a/b/slides.pptx')).toBe('📊');
    expect(materialIcon('document', 'a/b/paper.pdf')).toBe('📄');
    expect(materialIcon('video', null)).toBe('🎬');
    expect(materialIcon('link', null)).toBe('🔗');
  });
});
