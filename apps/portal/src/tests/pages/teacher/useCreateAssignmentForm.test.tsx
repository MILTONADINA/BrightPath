import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Capture the mutateAsync spies so we can assert the exact body sent.
const createMutateAsync = vi.fn().mockResolvedValue({ id: 'new-assignment-1' });
const updateMutateAsync = vi.fn().mockResolvedValue({ id: 'edit-assignment-1' });
const uploadMutateAsync = vi.fn().mockResolvedValue(undefined);
const deleteMutateAsync = vi.fn().mockResolvedValue(undefined);
const navigateMock = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateMock,
    useParams: () => ({}),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Africa/Nairobi' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/api/teacher-portal', () => ({
  teacherPortalService: {
    // The form now sources course+class options from getTeacherClassSubjects
    // (the /academic/courses response has no name/code or `classes` array).
    // Two rows for the same course prove they group into one course with two
    // class options (deduped).
    getTeacherClassSubjects: vi.fn().mockResolvedValue([
      { classId: 'class-section-9', className: '9A', courseId: 'course-1', courseName: 'Algebra', courseCode: 'MATH101' },
      { classId: 'class-section-10', className: '10B', courseId: 'course-1', courseName: 'Algebra', courseCode: 'MATH101' },
    ]),
    getTerms: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/hooks/useAssignments', () => ({
  useCreateAssignment: () => ({ mutateAsync: createMutateAsync }),
  useUpdateAssignment: () => ({ mutateAsync: updateMutateAsync }),
  useAssignment: () => ({ data: null, isLoading: false }),
  useUploadAssignmentFile: () => ({ mutateAsync: uploadMutateAsync }),
  useDeleteFile: () => ({ mutateAsync: deleteMutateAsync }),
}));

const dropzoneOptions = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('react-dropzone', () => ({
  useDropzone: (options: unknown) => {
    dropzoneOptions.current = options;
    return { getRootProps: () => ({}), getInputProps: () => ({}), isDragActive: false };
  },
}));

import { useCreateAssignmentForm } from '@/pages/teacher/hooks/useCreateAssignmentForm';
import { ASSIGNMENT_UPLOAD_ACCEPT } from '@/lib/storage/uploadPolicy';
import {
  assignmentDueFormValues,
  assignmentDueInstant,
} from '@/pages/teacher/assignment-due-time';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={qc}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

// A full form payload — includes every key the OLD onSubmit used to forward,
// so the test proves the 12 extra (non-whitelisted) keys are dropped.
const fullFormData: any = {
  title: 'Algebra HW',
  description: 'desc',
  instructions: 'inst',
  assignment_type: 'homework',
  course_id: 'course-1',
  class_id: 'class-section-9',
  term_id: 'term-1',
  due_date: new Date(2026, 4, 1),
  due_time: '14:30',
  close_date: new Date('2026-05-08T00:00:00.000Z'),
  total_points: 80,
  passing_points: 40,
  weight: 2,
  allow_late_submission: true,
  late_penalty_percent: 10,
  max_late_days: 3,
  allow_resubmission: true,
  max_resubmissions: 2,
  require_file_upload: true,
  require_text_entry: false,
  max_files: 4,
  max_file_size_mb: 8,
};

const DTO_KEYS = [
  'title',
  'description',
  'instructions',
  'assignment_type',
  'course_id',
  'class_section_id',
  'term_id',
  'due_date',
  'total_points',
  // Submission-policy fields now map to real lms_assignments columns and are
  // forwarded (allow_late_submission is enforced at submit time).
  'allow_late_submission',
  'late_penalty_percent',
];

describe('useCreateAssignmentForm.onSubmit', () => {
  beforeEach(() => {
    createMutateAsync.mockClear();
    updateMutateAsync.mockClear();
  });

  it('sends a body strictly matching CreateAssignmentDto (maps class_id -> class_section_id, drops extras)', async () => {
    const { result } = renderHook(() => useCreateAssignmentForm(), { wrapper });

    await result.current.onSubmit(fullFormData);

    expect(createMutateAsync).toHaveBeenCalledTimes(1);
    const body = createMutateAsync.mock.calls[0][0];

    // Only DTO-whitelisted keys present
    expect(Object.keys(body).sort()).toEqual([...DTO_KEYS].sort());

    // class_id mapped to class_section_id; no raw class_id leaks through
    expect(body.class_section_id).toBe('class-section-9');
    expect(body).not.toHaveProperty('class_id');

    // due_date is an ISO string combining date + time
    expect(typeof body.due_date).toBe('string');
    expect(body.due_date).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(body.due_date).toBe('2026-05-01T11:30:00.000Z');

    expect(body.title).toBe('Algebra HW');
    expect(body.course_id).toBe('course-1');
    expect(body.term_id).toBe('term-1');
    expect(body.total_points).toBe(80);

    // Submission-policy fields are forwarded (they map to real columns)
    expect(body.allow_late_submission).toBe(true);
    expect(body.late_penalty_percent).toBe(10);

    // None of the non-whitelisted keys are forwarded
    for (const extra of [
      'close_date',
      'passing_points',
      'weight',
      'max_late_days',
      'allow_resubmission',
      'max_resubmissions',
      'require_file_upload',
      'require_text_entry',
      'max_files',
      'max_file_size_mb',
      'due_time',
    ]) {
      expect(body).not.toHaveProperty(extra);
    }
  });

  it('round-trips edit deadlines in the tenant zone, not the browser zone', () => {
    const instant = assignmentDueInstant(
      new Date(2026, 4, 1),
      '14:30',
      'Africa/Nairobi',
    );
    expect(assignmentDueFormValues(instant, 'Africa/Nairobi')).toEqual({
      dueDate: new Date(2026, 4, 1),
      dueTime: '14:30',
    });
  });

  it('forces late_penalty_percent to 0 when late submissions are disallowed', async () => {
    const { result } = renderHook(() => useCreateAssignmentForm(), { wrapper });

    await result.current.onSubmit({
      ...fullFormData,
      allow_late_submission: false,
      late_penalty_percent: 25,
    });

    const body = createMutateAsync.mock.calls[0][0];
    expect(body.allow_late_submission).toBe(false);
    expect(body.late_penalty_percent).toBe(0);
  });

  it('groups class-subject rows into one course with deduped class options', async () => {
    const { result } = renderHook(() => useCreateAssignmentForm(), { wrapper });

    await waitFor(() => expect(result.current.courses?.length).toBe(1));
    const course = result.current.courses![0];
    expect(course).toMatchObject({ id: 'course-1', name: 'Algebra', code: 'MATH101' });
    // Two distinct class sections nest under the single course (the Class
    // dropdown was permanently empty before this fix).
    expect(course.classes.map((c: { id: string }) => c.id)).toEqual([
      'class-section-9',
      'class-section-10',
    ]);
  });

  // INV-STORAGE-006: an existing attachment is deleted by its row id; no
  // storage path exists on the read view and none is sent.
  it('deletes an existing attachment by its row id only', async () => {
    deleteMutateAsync.mockClear();
    const { result } = renderHook(() => useCreateAssignmentForm(), { wrapper });

    await result.current.handleDeleteExistingFile('attachment-7');

    expect(deleteMutateAsync).toHaveBeenCalledWith({
      fileId: 'attachment-7',
      fileType: 'assignment',
    });
  });

  it('offers exactly the types the backend admits for assignment uploads', () => {
    renderHook(() => useCreateAssignmentForm(), { wrapper });

    const accept = (dropzoneOptions.current as { accept: Record<string, string[]> }).accept;
    expect(Object.keys(accept).sort()).toEqual(Object.keys(ASSIGNMENT_UPLOAD_ACCEPT).sort());
    // `image/*` used to offer HEIC/BMP/TIFF, which the upload then refused.
    expect(accept).not.toHaveProperty('image/*');
  });
});
