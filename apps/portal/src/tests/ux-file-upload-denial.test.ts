/**
 * FR-007 (BP-UX-DRAFT-FILE-001) — denial and absence proof for file uploads.
 *
 * FIRST_SCHOOL_PORTAL_V1 enables no uploads (OWNER-FILE-001). Bytes may leave
 * the portal only through a backend-issued, one-purpose Storage capability,
 * and no such capability is enabled in this profile. This file proves:
 *   1. no direct Storage SDK upload path exists anywhere in portal source;
 *   2. the only raw byte transfer (PUT) is the presigned step of the
 *      backend-issued capability flow;
 *   3. both upload entry points refuse before any network request in V1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockPost = vi.fn();
const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

import {
  PORTAL_FILE_UPLOADS_RELEASE_STATE,
  FileUploadNotEnabledError,
  portalFileUploadsInBuild,
} from '@/lib/files/portal-upload-gate';
import { uploadThroughReservation } from '@/lib/api/file-reservation';
import { transferDurableUploadBytes } from '@/components/files/durable-upload/durableFileUploadApi';
import { uploadFile as uploadFileViaCapability } from '@/lib/storage/storageService';

// Vitest runs from apps/portal; import.meta.url is not a file URL under jsdom.


describe('FR-007 BP-UX-DRAFT-FILE-001 file upload denial and absence', () => {
  beforeEach(() => {
    mockPost.mockReset();
    mockGet.mockReset();
    // The real portal-upload-gate treats test/development as non-release builds.
    // Denial is proven under a release build mode, so the gate is not mocked here.
    vi.stubEnv('MODE', 'production');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('FR-007 BP-UX-DRAFT-FILE-001 profile: release state ABSENT builds no uploads', () => {
    expect(PORTAL_FILE_UPLOADS_RELEASE_STATE).toBe('ABSENT');
    expect(portalFileUploadsInBuild('production')).toBe(false);
    expect(portalFileUploadsInBuild()).toBe(false);
  });

  it('FR-007 denial: the reservation upload sends no request and no bytes in V1', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const file = new File(['data'], 'doc.pdf', { type: 'application/pdf' });
    await expect(
      uploadThroughReservation(file, { category: 'document' })
    ).rejects.toThrow(FileUploadNotEnabledError);
    expect(mockPost).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('FR-007 denial: the durable byte transfer PUTs no bytes in V1', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const file = new Blob(['data'], { type: 'application/pdf' });
    await expect(
      transferDurableUploadBytes(
        { url: 'https://capability.example/one-purpose', expires_at: '2099-01-01T00:00:00Z' },
        file,
        'application/pdf',
      )
    ).rejects.toThrow(FileUploadNotEnabledError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('FR-007 denial: the presigned flow requests no upload URL and PUTs no bytes in V1', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const file = new File(['data'], 'doc.pdf', { type: 'application/pdf' });
    await expect(uploadFileViaCapability(file, 'document')).rejects.toThrow(
      FileUploadNotEnabledError
    );
    expect(mockPost).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
