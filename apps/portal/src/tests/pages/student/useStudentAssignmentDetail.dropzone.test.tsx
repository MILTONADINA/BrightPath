import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ASSIGNMENT_UPLOAD_ACCEPT } from '@/lib/storage/uploadPolicy';

const dropzoneOptions = vi.hoisted(() => ({ current: undefined as unknown }));
const assignment = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock('react-router-dom', () => ({
  useParams: () => ({ assignmentId: 'assignment-1' }),
  useNavigate: () => vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));
vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: { getStudentProfile: vi.fn().mockResolvedValue({ id: 's1' }) },
}));
vi.mock('@/hooks/useAssignments', () => {
  const mutation = () => ({ mutateAsync: vi.fn() });
  return {
    useAssignment: () => ({ data: assignment.current, isLoading: false, error: null, refetch: vi.fn() }),
    useStudentSubmission: () => ({ data: null, isLoading: false, error: null, refetch: vi.fn() }),
    useSubmitAssignment: mutation,
    useSaveAssignmentDraft: mutation,
    useUploadSubmissionFile: mutation,
    useDeleteFile: mutation,
  };
});
vi.mock('react-dropzone', () => ({
  useDropzone: (options: unknown) => {
    dropzoneOptions.current = options;
    return { getRootProps: () => ({}), getInputProps: () => ({}), isDragActive: false };
  },
}));

import { useStudentAssignmentDetail } from '@/pages/student/hooks/useStudentAssignmentDetail';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

function acceptFor(allowedFileTypes: string[] | null | undefined) {
  assignment.current = {
    id: 'assignment-1',
    status: 'published',
    due_date: '2999-01-01T00:00:00Z',
    allowed_file_types: allowedFileTypes,
  };
  renderHook(() => useStudentAssignmentDetail(), { wrapper });
  return (dropzoneOptions.current as { accept: Record<string, string[]> }).accept;
}

const backendList = () => Object.keys(ASSIGNMENT_UPLOAD_ACCEPT).sort();

/**
 * The student picker must never admit a type the backend refuses for an
 * `assignment` upload: the page submits first and uploads after, so a refused
 * upload left a submitted assignment without its file.
 */
describe('useStudentAssignmentDetail dropzone accept', () => {
  beforeEach(() => {
    dropzoneOptions.current = undefined;
  });

  it('narrows to the teacher extensions the backend admits', () => {
    expect(acceptFor(['pdf', 'docx', 'txt'])).toEqual({
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    });
  });

  it.each([
    ['no allowed types', undefined],
    ['an empty list', []],
    ['only unmapped types', ['txt', 'mp4', 'zip']],
  ])('falls back to the backend list for %s instead of accepting every type', (_label, allowed) => {
    const accept = acceptFor(allowed as string[] | undefined);
    expect(Object.keys(accept).sort()).toEqual(backendList());
  });
});
