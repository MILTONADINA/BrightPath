import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'teacher' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const storageMocks = vi.hoisted(() => ({
  uploadFile: vi.fn().mockResolvedValue({ id: 'file-tagged-009', path: 'mock/path' }),
  deleteFile: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/services/storageService', () => storageMocks);

// Passthrough resolver so handleSubmit always reaches onSubmit with the current
// form values — lets us exercise the upload mutation's onSuccess (cache-key
// invalidation) without wiring real react-hook-form fields.
vi.mock('@/lib/forms/zodFormResolver', () => ({
  zodFormResolver: () => async (values: Record<string, unknown>) => ({ values, errors: {} }),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn().mockResolvedValue({ data: [] }), post: vi.fn().mockResolvedValue({ data: {} }) }
}));

vi.mock('@/hooks/useQuotaCheck', () => ({
  useQuotaCheck: () => ({ checkQuota: vi.fn().mockResolvedValue({ allowed: true }) }),
  QUOTA_KEYS: { STORAGE_GB: 'storage_gb' }
}));

vi.mock('@/components/courses/UploadMaterialFormActions', () => ({
  UploadMaterialFormActions: ({ onCancel, onFileChange }: any) => (
    <div data-testid="upload-material-form-actions">
      <button onClick={onCancel}>Cancel</button>
      <button
        type="button"
        data-testid="pick-file"
        onClick={() => onFileChange(new File(['x'], 'note.pdf', { type: 'application/pdf' }))}
      >
        Pick file
      </button>
      <button type="submit" data-testid="submit-upload">Upload</button>
    </div>
  )
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div data-testid="form">{children}</div>,
  FormControl: ({ children }: any) => <div data-testid="formcontrol">{children}</div>,
  FormField: ({ render }: any) => render({ field: { value: '', onChange: vi.fn(), name: 'test', ref: vi.fn() } }),
  FormItem: ({ children }: any) => <div data-testid="formitem">{children}</div>,
  FormLabel: ({ children }: any) => <label data-testid="formlabel">{children}</label>,
  FormMessage: () => <div data-testid="formmessage" />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="selectitem" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

import { UploadMaterialDialog } from '@/components/courses/UploadMaterialDialog';
import { backendApi } from '@/lib/backend-api';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UploadMaterialDialog', () => {
  const onOpenChange = vi.fn();

  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(<UploadMaterialDialog open={false} onOpenChange={onOpenChange} />);
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(<UploadMaterialDialog open={true} onOpenChange={onOpenChange} />);
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders dialog title when open', () => {
    const { getByText } = wrap(<UploadMaterialDialog open={true} onOpenChange={onOpenChange} />);
    expect(getByText('Upload Course Material')).toBeTruthy();
  });

  it('renders form actions when open', () => {
    const { getByTestId } = wrap(<UploadMaterialDialog open={true} onOpenChange={onOpenChange} />);
    expect(getByTestId('upload-material-form-actions')).toBeTruthy();
  });

  it('renders with a courseId prop', () => {
    const { getByTestId } = wrap(<UploadMaterialDialog open={true} onOpenChange={onOpenChange} courseId="course-1" />);
    expect(getByTestId('dialog')).toBeTruthy();
  });

  describe('upload success cache invalidation', () => {
    beforeEach(() => vi.clearAllMocks());

    it('invalidates the underscore ["course_materials"] key (matches useCourseMaterials), not the stale hyphen key', async () => {
      const freshQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const invalidateSpy = vi.spyOn(freshQc, 'invalidateQueries');

      const { getByTestId } = render(
        <QueryClientProvider client={freshQc}>
          <MemoryRouter>
            <UploadMaterialDialog open={true} onOpenChange={vi.fn()} courseId="course-1" />
          </MemoryRouter>
        </QueryClientProvider>,
      );

      // Select a file (mutation requires selectedFile) then submit.
      fireEvent.click(getByTestId('pick-file'));
      fireEvent.click(getByTestId('submit-upload'));

      await waitFor(() => {
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['course_materials'] });
      });
      // Guard against the regression: the stale hyphenated key must never be used.
      const usedHyphenKey = invalidateSpy.mock.calls.some(
        ([arg]) => Array.isArray((arg as { queryKey?: unknown[] })?.queryKey) &&
          (arg as { queryKey: unknown[] }).queryKey[0] === 'course-materials',
      );
      expect(usedHyphenKey).toBe(false);
    });

    it('omits tenant_id and uploaded_by from the multipart body (CreateCourseMaterialDto whitelist)', async () => {
      const freshQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

      const { getByTestId } = render(
        <QueryClientProvider client={freshQc}>
          <MemoryRouter>
            <UploadMaterialDialog open={true} onOpenChange={vi.fn()} courseId="course-1" />
          </MemoryRouter>
        </QueryClientProvider>,
      );

      fireEvent.click(getByTestId('pick-file'));
      fireEvent.click(getByTestId('submit-upload'));

      const postSpy = vi.mocked(backendApi.post);
      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/course-materials', expect.any(FormData), expect.any(Object));
      });
      const body = postSpy.mock.calls.find(([url]) => url === '/course-materials')?.[1] as FormData;
      // Non-whitelisted keys would trip forbidNonWhitelisted (400) — they must be absent.
      expect(body.has('tenant_id')).toBe(false);
      expect(body.has('uploaded_by')).toBe(false);
      // Only the DTO-whitelisted fields are sent; the server mints the storage key.
      expect(body.get('course_id')).toBe('course-1');
      expect(body.get('category')).toBeTruthy();
      expect(body.get('is_published')).not.toBeNull();
      const sent = body.get('file') as File;
      expect(sent.name).toBe('note.pdf');
      expect(sent.type).toBe('application/pdf');
      expect(body.has('file_path')).toBe(false);
      // No client-side storage record is created before the metadata POST.
      expect(storageMocks.uploadFile).not.toHaveBeenCalled();
    });

    it('retries metadata finalize with one idempotency key after a lost response', async () => {
      const postSpy = vi.mocked(backendApi.post);
      postSpy.mockRejectedValueOnce(new Error('response lost')).mockResolvedValueOnce({ data: {} });
      const { getByTestId } = render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter><UploadMaterialDialog open onOpenChange={vi.fn()} courseId="course-1" /></MemoryRouter>
        </QueryClientProvider>,
      );
      fireEvent.click(getByTestId('pick-file'));
      fireEvent.click(getByTestId('submit-upload'));

      await waitFor(() => expect(postSpy).toHaveBeenCalledTimes(2));
      const firstKey = (postSpy.mock.calls[0][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];
      expect(firstKey).toMatch(/^course-material:[0-9a-f-]{36}$/);
      expect(postSpy.mock.calls[1][2]).toEqual(postSpy.mock.calls[0][2]);
    });

    it('surfaces a failed metadata write and creates no client-side storage record to compensate', async () => {
      vi.mocked(backendApi.post).mockRejectedValue(new Error('metadata unavailable'));
      const { getByTestId } = render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter><UploadMaterialDialog open onOpenChange={vi.fn()} courseId="course-1" /></MemoryRouter>
        </QueryClientProvider>,
      );
      fireEvent.click(getByTestId('pick-file'));
      fireEvent.click(getByTestId('submit-upload'));

      // The server purges bytes when the row write fails (INV-STORAGE-003), so
      // the client has no storage record to delete.
      await waitFor(() => expect(backendApi.post).toHaveBeenCalledTimes(2));
      expect(storageMocks.uploadFile).not.toHaveBeenCalled();
      expect(storageMocks.deleteFile).not.toHaveBeenCalled();
    });
  });
});
