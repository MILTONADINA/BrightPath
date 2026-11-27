/**
 * Multipart body for POST /course-materials (INV-STORAGE-003).
 *
 * The file travels as the `file` part. The server stores the bytes, mints the
 * Storage key and measures the size, so the client sends no file_path,
 * file_name, file_type or file_size. Empty optional fields are omitted so the
 * backend's UUID/boolean validators see only real values.
 */

export interface CourseMaterialFormFields {
  title: string;
  description?: string | null;
  category: string;
  course_id?: string | null;
  class_id?: string | null;
  is_published?: boolean;
}

export function buildCourseMaterialFormData(
  file: File,
  fields: CourseMaterialFormFields,
): FormData {
  const form = new FormData();
  form.append('title', fields.title);
  if (fields.description) form.append('description', fields.description);
  if (fields.course_id) form.append('course_id', fields.course_id);
  if (fields.class_id) form.append('class_id', fields.class_id);
  form.append('category', fields.category);
  if (fields.is_published !== undefined) {
    form.append('is_published', String(fields.is_published));
  }
  form.append('file', file, file.name);
  return form;
}
