import { describe, it, expect } from 'vitest';
import { buildCourseMaterialFormData } from '@/lib/api/course-material-form';

describe('buildCourseMaterialFormData (INV-STORAGE-003)', () => {
  const file = new File(['%PDF'], 'syllabus.pdf', { type: 'application/pdf' });

  it('sends the bytes as the file part with the original name', () => {
    const form = buildCourseMaterialFormData(file, { title: 'T', category: 'document' });
    const sent = form.get('file') as File;
    expect(sent).toBeInstanceOf(File);
    expect(sent.name).toBe('syllabus.pdf');
    expect(sent.type).toBe('application/pdf');
  });

  it('never sends the client-side storage fields the server now owns', () => {
    const form = buildCourseMaterialFormData(file, { title: 'T', category: 'document', is_published: true });
    for (const key of ['file_path', 'file_name', 'file_type', 'file_size', 'tenant_id', 'uploaded_by']) {
      expect(form.has(key)).toBe(false);
    }
  });

  it('maps is_published to the string the backend coerces', () => {
    expect(buildCourseMaterialFormData(file, { title: 'T', category: 'document', is_published: true }).get('is_published')).toBe('true');
    expect(buildCourseMaterialFormData(file, { title: 'T', category: 'document', is_published: false }).get('is_published')).toBe('false');
  });

  it('omits undefined, null and empty optional fields', () => {
    const form = buildCourseMaterialFormData(file, {
      title: 'T',
      category: 'document',
      description: '',
      course_id: null,
      class_id: '',
    });
    expect(form.has('description')).toBe(false);
    expect(form.has('course_id')).toBe(false);
    expect(form.has('class_id')).toBe(false);
    expect(form.has('is_published')).toBe(false);
  });

  it('forwards course and class ids and description when present', () => {
    const form = buildCourseMaterialFormData(file, {
      title: 'Algebra',
      description: 'Week 1',
      category: 'notes',
      course_id: '11111111-1111-1111-1111-111111111111',
      class_id: '22222222-2222-2222-2222-222222222222',
    });
    expect(form.get('title')).toBe('Algebra');
    expect(form.get('description')).toBe('Week 1');
    expect(form.get('category')).toBe('notes');
    expect(form.get('course_id')).toBe('11111111-1111-1111-1111-111111111111');
    expect(form.get('class_id')).toBe('22222222-2222-2222-2222-222222222222');
  });
});
