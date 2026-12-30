/**
 * US-15.3 / US-15.4 / FR-007 / FR-011 / FR-012 behaviour test for the portal
 * durable upload element. Written per the 2026-11-10 owner order; NOT run
 * until the whole platform is coded.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  transfer: vi.fn(),
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { defaults: { baseURL: '/api/v1' }, post: mocks.post },
}));

vi.mock('./durableFileUploadApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./durableFileUploadApi')>();
  return {
    ...actual,
    sha256Hex: vi.fn().mockResolvedValue('a'.repeat(64)),
    transferDurableUploadBytes: mocks.transfer,
  };
});

import { DurableFileUpload } from './DurableFileUpload';
import { DurableUploadTransferError } from './durableFileUploadApi';

const REF = 'r'.repeat(43);
const SCOPE = '11111111-1111-4111-8111-111111111111';
const FILE_ID = '22222222-2222-4222-8222-222222222222';
const SECRET_URL = 'https://storage.example/object?token=SECRET-CAPABILITY';

function reservation(url = SECRET_URL) {
  return {
    data: {
      reservation_ref: REF,
      capability: { url, expires_at: '2026-11-12T00:10:00Z' },
      offset: 0,
      expires_at: '2026-11-12T00:10:00Z',
    },
  };
}

function pick(name = 'report.pdf') {
  const input = screen.getByTestId('durable-upload-input') as HTMLInputElement;
  const file = new File(['%PDF-1.7 hello'], name, { type: 'application/pdf' });
  fireEvent.change(input, { target: { files: [file] } });
  return file;
}

function renderEnabled(extra: Partial<Parameters<typeof DurableFileUpload>[0]> = {}) {
  return render(
    <DurableFileUpload
      enabled
      purpose="document"
      scopeRef={SCOPE}
      purposeHelp="PDF up to 10 MB."
      {...extra}
    />,
  );
}

describe('US-15.3 durable file upload (portal)', () => {
  beforeEach(() => {
    mocks.post.mockReset();
    mocks.transfer.mockReset();
    mocks.transfer.mockResolvedValue(undefined);
    vi.stubGlobal('crypto', { ...globalThis.crypto, randomUUID: () => '33333333-3333-4333-8333-333333333333' });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('is disabled by default and never calls the backend', () => {
    render(<DurableFileUpload purpose="document" scopeRef={SCOPE} purposeHelp="x" />);
    expect(screen.getByTestId('durable-upload-disabled')).toBeInTheDocument();
    expect(screen.queryByTestId('durable-upload-input')).toBeNull();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('names the hidden file input by its visible choose-file label', () => {
    renderEnabled({ label: 'Attach report' });
    const input = screen.getByTestId('durable-upload-input');
    expect(screen.getByLabelText('Attach report')).toBe(input);
    expect(input).toHaveAccessibleName('Attach report');
    expect(input).toHaveAccessibleDescription('PDF up to 10 MB.');
  });

  it('reserves with no client path, transfers, confirms and shows Checking, not attached', async () => {
    mocks.post
      .mockResolvedValueOnce(reservation())
      .mockResolvedValueOnce({ data: { file_id: FILE_ID, state: 'QUARANTINED', replayed: false } });
    const onQuarantined = vi.fn();
    renderEnabled({ onQuarantined });
    pick();

    await waitFor(() => expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Checking'));
    const [reserveUrl, reserveBody] = mocks.post.mock.calls[0];
    expect(reserveUrl).toBe('/files/reservations');
    expect(Object.keys(reserveBody).sort()).toEqual(
      ['checksum', 'content_type', 'expected_bytes', 'intent_id', 'purpose', 'scope_ref'],
    );
    expect(mocks.post.mock.calls[1][0]).toBe(`/files/reservations/${REF}/confirm`);
    expect(screen.getByTestId('durable-upload-checking')).toHaveTextContent('not attached yet');
    expect(screen.queryByTestId('durable-upload-ready')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(onQuarantined).toHaveBeenCalledWith(FILE_ID);
    expect(screen.getByTestId('durable-upload-live')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByTestId('durable-upload-live')).toHaveTextContent('being checked');
  });

  it('never persists or renders the signed capability (FR-007)', async () => {
    mocks.post
      .mockResolvedValueOnce(reservation())
      .mockResolvedValueOnce({ data: { file_id: FILE_ID, state: 'QUARANTINED', replayed: false } });
    const { container } = renderEnabled();
    pick();
    await waitFor(() => expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Checking'));
    expect(container.innerHTML).not.toContain('SECRET-CAPABILITY');
    expect(JSON.stringify({ ...localStorage })).not.toContain('SECRET-CAPABILITY');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('SECRET-CAPABILITY');
  });

  it('reacquires a fresh capability once when the transfer fails', async () => {
    mocks.transfer.mockRejectedValueOnce(new DurableUploadTransferError(403));
    mocks.post
      .mockResolvedValueOnce(reservation())
      .mockResolvedValueOnce(reservation('https://storage.example/fresh'))
      .mockResolvedValueOnce({ data: { file_id: FILE_ID, state: 'QUARANTINED', replayed: false } });
    renderEnabled();
    pick();
    await waitFor(() => expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Checking'));
    expect(mocks.post.mock.calls[1]).toEqual([
      `/files/reservations/${REF}/reacquire`,
      { offset: 0, intent_id: expect.any(String) },
    ]);
    expect(mocks.transfer.mock.calls[1][0].url).toBe('https://storage.example/fresh');
  });

  it('shows Expired with what-to-do copy on a typed reservation denial', async () => {
    mocks.transfer.mockRejectedValueOnce(new DurableUploadTransferError(400));
    mocks.post
      .mockResolvedValueOnce(reservation())
      .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'FILE.RESERVATION.INVALID' } } } });
    renderEnabled();
    pick();
    await waitFor(() => expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Expired'));
    expect(screen.getByTestId('durable-upload-problem')).toHaveTextContent('Choose the file again');
    expect(screen.getByRole('button', { name: 'Choose file again' })).toBeInTheDocument();
  });

  it('shows Rejected with actionable copy for a refused type (FR-011)', async () => {
    mocks.post.mockRejectedValueOnce({ response: { status: 400, data: { error: { code: 'FILE.TYPE_NOT_ALLOWED' } } } });
    renderEnabled();
    pick('virus.exe');
    await waitFor(() => expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Rejected'));
    expect(screen.getByTestId('durable-upload-problem')).toHaveTextContent('Choose a file in an accepted format');
    expect(mocks.transfer).not.toHaveBeenCalled();
  });

  it('becomes Ready only from a conclusive USABLE outcome for the same file (US-15.4, FR-012)', async () => {
    mocks.post
      .mockResolvedValueOnce(reservation())
      .mockResolvedValueOnce({ data: { file_id: FILE_ID, state: 'QUARANTINED', replayed: false } });
    const { rerender } = renderEnabled();
    pick();
    await waitFor(() => expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Checking'));

    const props = { enabled: true, purpose: 'document', scopeRef: SCOPE, purposeHelp: 'x' };
    rerender(<DurableFileUpload {...props} conclusiveOutcome={{ fileId: 'other', outcome: 'USABLE' }} />);
    expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Checking');

    rerender(<DurableFileUpload {...props} conclusiveOutcome={{ fileId: FILE_ID, outcome: 'USABLE' }} />);
    await waitFor(() => expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Ready'));
  });

  it('a scanner rejection keeps the file unattached with guidance', async () => {
    mocks.post
      .mockResolvedValueOnce(reservation())
      .mockResolvedValueOnce({ data: { file_id: FILE_ID, state: 'QUARANTINED', replayed: false } });
    const { rerender } = renderEnabled();
    pick();
    await waitFor(() => expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Checking'));
    rerender(
      <DurableFileUpload enabled purpose="document" scopeRef={SCOPE} purposeHelp="x"
        conclusiveOutcome={{ fileId: FILE_ID, outcome: 'REJECTED' }} />,
    );
    await waitFor(() => expect(screen.getByTestId('durable-upload-state')).toHaveTextContent('Rejected'));
    expect(screen.getByTestId('durable-upload-problem')).toHaveTextContent('did not pass the safety check');
  });
});
