/**
 * FR-004 (Feature 79 Screen Requirements) - document upload states.
 *
 * Progress with cancel; "Awaiting safety check" for quarantine; "This file
 * type is not allowed" for UNSUPPORTED_CONTENT_TYPE or a rejected file; "You
 * do not have access to this file" for a denial; offline disables upload with
 * an explicit message. States come from the error CODE, never the HTTP status,
 * are announced through aria-live, and a file is never previewed inline.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  DocumentUploadStatus,
  OFFLINE_UPLOAD_MESSAGE,
} from '@/pages/admin/document-upload-status';
import { UPLOAD_MESSAGES, uploadPhaseFromError, useDocumentUploadFlow } from '@/pages/admin/document-upload-status.helpers';
import type { UploadDocumentInput } from '@/lib/api/documents';
import DocumentManager from '@/pages/admin/DocumentManager';

const managerState = vi.hoisted(() => ({ online: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => managerState.online }));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useDocuments: () => ({
    data: {
      items: [
        {
          id: 'doc-1',
          title: 'Report card scan',
          document_type: 'image/png',
          file_size: 2048,
          file_url: 'https://files.example/doc-1.png',
          created_at: '2026-11-12T08:00:00Z',
        },
      ],
      pageInfo: { page: 1, limit: 25, total: 1, hasMore: false },
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useDeleteDocument: () => ({ mutate: vi.fn(), isPending: false }),
  useUploadDocument: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function apiError(status: number, code?: string, details?: Record<string, unknown>) {
  return {
    isAxiosError: true,
    response: { status, data: { success: false, error: { code, message: 'x', details: details ?? null } } },
  };
}

describe('FR-004 upload state mapping is by error code, not HTTP status', () => {
  it.each([
    [apiError(409, 'SECURITY.FILE.NOT_USABLE', { lifecycle_state: 'quarantined' }), 'quarantined'],
    [apiError(409, 'SECURITY.FILE.NOT_USABLE', { lifecycle_state: 'rejected' }), 'not_allowed'],
    [apiError(415, 'SECURITY.CONTENT_TYPE.UNSUPPORTED'), 'not_allowed'],
    [apiError(403, 'FORBIDDEN'), 'denied'],
    [apiError(403, 'AUTH.ROLE.INSUFFICIENT'), 'denied'],
    [apiError(413, 'PAYLOAD_TOO_LARGE'), 'too_large'],
    [{ code: 'ERR_CANCELED', name: 'CanceledError' }, 'cancelled'],
  ])('maps %o to %s', (error, phase) => {
    expect(uploadPhaseFromError(error)).toBe(phase);
  });

  it('ignores the HTTP status when the code disagrees or is missing', () => {
    // A 415 without a code is a generic failure, not "type not allowed".
    expect(uploadPhaseFromError(apiError(415))).toBe('failed');
    // A 403 carrying the content-type code follows the code.
    expect(uploadPhaseFromError(apiError(403, 'SECURITY.CONTENT_TYPE.UNSUPPORTED'))).toBe('not_allowed');
    // A 409 for some other conflict is not a quarantine.
    expect(uploadPhaseFromError(apiError(409, 'CONFLICT'))).toBe('failed');
    expect(uploadPhaseFromError(new Error('Permission denied'))).toBe('failed');
    expect(uploadPhaseFromError(undefined)).toBe('failed');
  });

  it('uses the exact spec copy', () => {
    expect(UPLOAD_MESSAGES.quarantined).toBe('Awaiting safety check');
    expect(UPLOAD_MESSAGES.not_allowed).toBe('This file type is not allowed');
    expect(UPLOAD_MESSAGES.denied).toBe('You do not have access to this file');
  });
});

describe('FR-004 DocumentUploadStatus', () => {
  it('shows progress with a cancel control and announces it politely', () => {
    const onCancel = vi.fn();
    render(<DocumentUploadStatus phase="uploading" progress={42} online onCancel={onCancel} />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Uploading 42%');
    expect(screen.getByRole('progressbar', { name: 'Upload progress' })).toHaveAttribute('aria-valuenow', '42');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel upload' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['quarantined', 'Awaiting safety check'],
    ['not_allowed', 'This file type is not allowed'],
    ['denied', 'You do not have access to this file'],
  ] as const)('announces %s as an alert', (phase, text) => {
    render(<DocumentUploadStatus phase={phase} progress={0} online onCancel={vi.fn()} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('aria-live', 'assertive');
    expect(alert).toHaveTextContent(text);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('offline shows the explicit online-only message and no progress or cancel', () => {
    render(<DocumentUploadStatus phase="uploading" progress={10} online={false} onCancel={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent(OFFLINE_UPLOAD_MESSAGE);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel upload' })).toBeNull();
  });
});

describe('FR-004 useDocumentUploadFlow', () => {
  const file = new File(['%PDF-1.4'], 'report.pdf', { type: 'application/pdf' });

  it('reports progress then completion', async () => {
    const upload = vi.fn(async (input: UploadDocumentInput) => {
      input.transport?.onProgress?.(55);
      return { id: 'd1' };
    });
    const { result } = renderHook(() => useDocumentUploadFlow(upload));
    await act(async () => {
      await result.current.start(file);
    });
    expect(upload.mock.calls[0][0]).toMatchObject({ title: 'report.pdf', file });
    expect(result.current.phase).toBe('done');
  });

  it('cancel aborts the in-flight request and lands in the cancelled state', async () => {
    let seen: AbortSignal | undefined;
    const upload = vi.fn(
      (input: UploadDocumentInput) =>
        new Promise((_resolve, reject) => {
          seen = input.transport?.signal;
          seen?.addEventListener('abort', () => reject({ code: 'ERR_CANCELED', name: 'CanceledError' }));
        }),
    );
    const { result } = renderHook(() => useDocumentUploadFlow(upload));
    let pending: Promise<void> | undefined;
    act(() => {
      pending = result.current.start(file);
    });
    expect(result.current.phase).toBe('uploading');
    await act(async () => {
      result.current.cancel();
      await pending;
    });
    expect(seen?.aborted).toBe(true);
    expect(result.current.phase).toBe('cancelled');
  });

  it('a quarantine response lands in "Awaiting safety check"', async () => {
    const upload = vi.fn(async () => {
      throw apiError(409, 'SECURITY.FILE.NOT_USABLE', { lifecycle_state: 'quarantined' });
    });
    const { result } = renderHook(() => useDocumentUploadFlow(upload));
    await act(async () => {
      await result.current.start(file);
    });
    expect(result.current.phase).toBe('quarantined');
  });
});

describe('FR-004 DocumentManager never previews a file inline', () => {
  it('renders no iframe/embed/object/img preview and wires the online-only gate', () => {
    const dir = join(__dirname, '..', '..', 'pages', 'admin');
    const source =
      readFileSync(join(dir, 'DocumentManager.tsx'), 'utf8') +
      readFileSync(join(dir, 'document-upload-status.tsx'), 'utf8');
    expect(source).not.toMatch(/<(iframe|embed|object)\b/i);
    expect(source).not.toMatch(/<img\b/i);
    expect(source).not.toMatch(new RegExp(['dangerously', 'Set', 'Inner', 'HTML'].join('')));
    expect(source).toContain('useOnlineStatus');
    expect(source).toContain('!isOnline');
    expect(source).not.toMatch(/response\??\.status\s*===/);
  });
});

describe('FR-004 behaviour: the rendered DocumentManager previews nothing inline and gates upload on connectivity', () => {
  it('lists an image document as text only, with no img, iframe, embed or object element', () => {
    managerState.online = true;
    const { container } = render(<DocumentManager />);
    expect(screen.getByText('Report card scan')).toBeInTheDocument();
    expect(container.querySelectorAll('img, iframe, embed, object')).toHaveLength(0);
    expect(screen.getByRole('button', { name: /upload document/i })).toBeEnabled();
  });

  it('disables upload while offline and says why', () => {
    managerState.online = false;
    render(<DocumentManager />);
    const button = screen.getByRole('button', { name: /upload document/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', OFFLINE_UPLOAD_MESSAGE);
    managerState.online = true;
  });
});
