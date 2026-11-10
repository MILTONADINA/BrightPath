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
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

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

import { FILE_UPLOADS_ENABLED, FileUploadNotEnabledError } from '@/lib/file-upload-gate';
import { uploadFile as uploadFileViaCapabilityApi } from '@/lib/api/storage';
import { uploadFile as uploadFileViaCapability } from '@/lib/storage/storageService';

// Vitest runs from apps/portal; import.meta.url is not a file URL under jsdom.
const SRC_ROOT = path.resolve(process.cwd(), 'src');

const DIRECT_STORAGE_SDK_PATTERNS: RegExp[] = [
  /\bstorage\s*\.\s*from\s*\(/,
  /\bcreateSignedUploadUrl\b/,
  /\buploadToSignedUrl\b/,
  /@supabase\/storage-js/,
  /\bsupabase\s*\.\s*storage\b/,
];

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'tests' || entry === 'integrations') continue;
      out.push(...listSourceFiles(full));
      continue;
    }
    if (/\.(ts|tsx)$/.test(entry) && !/\.(test|spec)\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

const relative = (file: string) => path.relative(SRC_ROOT, file).split(path.sep).join('/');

// Comment lines may name the forbidden SDK to explain the rule; only code counts.
const codeOnly = (text: string) =>
  text
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
    .join('\n');

describe('FR-007 BP-UX-DRAFT-FILE-001 file upload denial and absence', () => {
  beforeEach(() => {
    mockPost.mockReset();
    mockGet.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('FR-007 profile: FIRST_SCHOOL_PORTAL_V1 enables no uploads', () => {
    expect(FILE_UPLOADS_ENABLED).toBe(false);
  });

  it('FR-007 absence: no direct Storage SDK upload path exists in portal source', () => {
    const hits: string[] = [];
    for (const file of listSourceFiles(SRC_ROOT)) {
      const text = codeOnly(readFileSync(file, 'utf8'));
      for (const pattern of DIRECT_STORAGE_SDK_PATTERNS) {
        if (pattern.test(text)) hits.push(`${relative(file)} :: ${pattern.source}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('FR-007 capability-only bytes: the only raw PUT of file bytes is the presigned step in lib/storage/storageService.ts', () => {
    const putSites: string[] = [];
    for (const file of listSourceFiles(SRC_ROOT)) {
      const text = codeOnly(readFileSync(file, 'utf8'));
      if (/method:\s*['"]PUT['"]/.test(text)) putSites.push(relative(file));
    }
    expect(putSites).toEqual(['lib/storage/storageService.ts']);
  });

  it('FR-007 denial: the multipart uploadFile sends no request and no bytes in V1', async () => {
    const file = new File(['data'], 'doc.pdf', { type: 'application/pdf' });
    await expect(
      uploadFileViaCapabilityApi(file, 'shared-resources', 't1/doc.pdf')
    ).rejects.toThrow(FileUploadNotEnabledError);
    expect(mockPost).not.toHaveBeenCalled();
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
