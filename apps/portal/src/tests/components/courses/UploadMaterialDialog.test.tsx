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
  // INV-STORAGE-006: the confirmed record carries no provider path.
  uploadFile: vi.fn().mockResolvedValue({ id: 'file-tagged-009' }),
  deleteFile: vi.fn().mockResolvedValue(undefined),
}));
// Only the byte transfer and compensation are stubbed: attachWhenReady and
// isFileNotReadyError are the real retry policy the dialog ships with.
vi.mock('@/lib/services/storageService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/services/storageService')>()),
  uploadFile: storageMocks.uploadFile,
  deleteFile: storageMocks.deleteFile,
}));

// Passthrough resolver so handleSubmit always reaches onSubmit with the current
// form values — lets us exercise the upload mutation's onSuccess (cache-key
// invalidation) without wiring real react-hook-form fields.
vi.mock('@hookform/resolvers/zod', () => ({
  zodResolver: () => async (values: Record<string, unknown>) => ({ values, errors: {} }),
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
import { toast } from 'sonner';

type PostConfig = { headers?: Record<string, string> };

function apiError(status: number, code: string) {
  return Object.assign(new Error(code), {
    response: { status, data: { error: { code } } },
  });
}

/**
 * The backend as the dialog meets it, including the global
 * IdempotencyInterceptor: a keyed request whose handler threw is
 * INDETERMINATE for 24h, so the key's every later use is refused with 409
 * IDEMPOTENCY_OUTCOME_INDETERMINATE and the handler never runs again
 * (INV-CONC-002). `handler` is the course-material create itself.
 */
function backendWithInterceptor(handler: (attempt: number) => Promise<unknown>) {
  const indeterminate = new Set<string>();
  let handlerCalls = 0;
  vi.mocked(backendApi.post).mockImplementation((async (
    url: string,
    _body?: unknown,
    config?: PostConfig,
  ) => {
    if (url !== '/course-materials') return { data: {} };
    const headers = config?.headers ?? {};
    const key = headers['Idempotency-Key'] ?? headers['idempotency-key'];
    if (key && indeterminate.has(key)) {
      throw apiError(409, 'IDEMPOTENCY_OUTCOME_INDETERMINATE');
    }
    handlerCalls += 1;
    try {
      return await handler(handlerCalls);
    } catch (error) {
      if (key) indeterminate.add(key);
      throw error;
    }
  }) as never);
  return { handlerCalls: () => handlerCalls };
}

function idempotencyHeadersSent(): unknown[] {
  return vi
    .mocked(backendApi.post)
    .mock.calls.filter(([url]) => url === '/course-materials')
    .map(([, , config]) => config as PostConfig | undefined)
    .filter((config) =>
      Object.keys(config?.headers ?? {}).some((name) => /idempotency/i.test(name)),
    );
}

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

    it('omits tenant_id and uploaded_by from the POST body (CreateCourseMaterialDto whitelist)', async () => {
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
        expect(postSpy).toHaveBeenCalledWith('/course-materials', expect.any(Object));
      });
      const body = postSpy.mock.calls.find(([url]) => url === '/course-materials')?.[1] as Record<string, unknown>;
      // Non-whitelisted keys would trip forbidNonWhitelisted (400) — they must be absent.
      expect(body).not.toHaveProperty('tenant_id');
      expect(body).not.toHaveProperty('uploaded_by');
      // Only the DTO-whitelisted fields are sent.
      expect(body).toMatchObject({
        title: expect.anything(),
        course_id: 'course-1',
        category: expect.anything(),
        file_name: 'note.pdf',
        file_id: 'file-tagged-009',
        file_type: 'application/pdf',
        is_published: expect.anything(),
      });
      expect(body).not.toHaveProperty('file_path');
      // Confirm carried no entity binding — the create binds the opaque id.
      expect(storageMocks.uploadFile).toHaveBeenCalledWith(expect.any(File), 'document');
    });

    it('retries metadata finalize once after a lost response, relying on the file binding instead of an idempotency key', async () => {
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
      expect(postSpy.mock.calls[1][1]).toEqual(postSpy.mock.calls[0][1]);
      expect(idempotencyHeadersSent()).toEqual([]);
      expect(storageMocks.deleteFile).not.toHaveBeenCalled();
    });

    it('attaches after FILE.NOT_READY through the real attachWhenReady without tripping the idempotency interceptor', async () => {
      vi.useFakeTimers();
      try {
        const backend = backendWithInterceptor(async (attempt) => {
          // The bounded inline inspection was inconclusive on the first try.
          if (attempt === 1) throw apiError(409, 'FILE.NOT_READY');
          return { data: { id: 'material-1' } };
        });
        const { getByTestId } = render(
          <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <MemoryRouter><UploadMaterialDialog open onOpenChange={vi.fn()} courseId="course-1" /></MemoryRouter>
          </QueryClientProvider>,
        );
        fireEvent.click(getByTestId('pick-file'));
        fireEvent.click(getByTestId('submit-upload'));

        // The real backoff: the second attempt runs after 1 s.
        await vi.advanceTimersByTimeAsync(1000);
        await vi.waitFor(() =>
          expect(toast.success).toHaveBeenCalledWith('Material uploaded successfully'),
        );
        expect(backend.handlerCalls()).toBe(2);
        expect(idempotencyHeadersSent()).toEqual([]);
        expect(storageMocks.deleteFile).not.toHaveBeenCalled();
        expect(toast.error).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('soft-deletes the confirmed file record when metadata cannot be finalized', async () => {
      vi.mocked(backendApi.post).mockRejectedValue(new Error('metadata unavailable'));
      const { getByTestId } = render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter><UploadMaterialDialog open onOpenChange={vi.fn()} courseId="course-1" /></MemoryRouter>
        </QueryClientProvider>,
      );
      fireEvent.click(getByTestId('pick-file'));
      fireEvent.click(getByTestId('submit-upload'));

      await waitFor(() => expect(storageMocks.deleteFile).toHaveBeenCalledWith('file-tagged-009'));
    });
  });
});
