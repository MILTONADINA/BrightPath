import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ASSIGNMENT_UPLOAD_ACCEPT,
  ASSIGNMENT_UPLOAD_MAX_BYTES,
  assignmentDropzoneAccept,
} from '@/lib/storage/uploadPolicy';

/** The backend source that is authoritative for the picker mirror. */
const BACKEND_DTO = resolve(process.cwd(), '../../backend/src/files/dto/upload-url.dto.ts');

function backendAssignmentMimeTypes(): string[] {
  const source = readFileSync(BACKEND_DTO, 'utf8');
  const allowList = source.slice(source.indexOf('export const ALLOWED_MIME_TYPES'));
  const block = /\[FileCategory\.ASSIGNMENT\]:\s*\[([^\]]*)\]/.exec(allowList);
  if (!block) throw new Error('assignment allow-list not found in the backend DTO');
  return [...block[1].matchAll(/'([^']+)'/g)].map((match) => match[1]).sort();
}

function backendAssignmentMaxBytes(): number {
  const source = readFileSync(BACKEND_DTO, 'utf8');
  const limits = source.slice(source.indexOf('export const FILE_SIZE_LIMITS'));
  const entry = /\[FileCategory\.ASSIGNMENT\]:\s*([0-9\s*]+),/.exec(limits);
  if (!entry) throw new Error('assignment size limit not found in the backend DTO');
  return entry[1]
    .split('*')
    .map((factor) => Number(factor.trim()))
    .reduce((product, factor) => product * factor, 1);
}

describe('assignment upload picker policy', () => {
  it('mirrors exactly the backend assignment MIME allow-list (drift guard)', () => {
    expect(Object.keys(ASSIGNMENT_UPLOAD_ACCEPT).sort()).toEqual(backendAssignmentMimeTypes());
  });

  it('mirrors the backend assignment size ceiling (drift guard)', () => {
    expect(ASSIGNMENT_UPLOAD_MAX_BYTES).toBe(backendAssignmentMaxBytes());
  });

  it('keeps only the teacher extensions the backend admits', () => {
    expect(assignmentDropzoneAccept(['pdf', 'DOCX', '.jpg', 'txt', 'mp4'])).toEqual({
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'image/jpeg': ['.jpg'],
    });
  });

  it('never returns an empty accept (which would admit every type)', () => {
    for (const allowed of [undefined, null, [], ['txt', 'zip', 'mp4']]) {
      const accept = assignmentDropzoneAccept(allowed);
      expect(Object.keys(accept).sort()).toEqual(Object.keys(ASSIGNMENT_UPLOAD_ACCEPT).sort());
    }
  });

  it('lists each extension once even when the teacher repeats it', () => {
    expect(assignmentDropzoneAccept(['jpg', 'jpeg', 'JPG'])).toEqual({
      'image/jpeg': ['.jpg', '.jpeg'],
    });
  });
});
