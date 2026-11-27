import { classifyUpload, detectContentType } from './detected-file-type.helper';
import { admitUploadOrThrow } from './upload-disposition.helper';

const bytes = (...parts: (number[] | string)[]) =>
  Buffer.concat(
    parts.map((p) =>
      typeof p === 'string' ? Buffer.from(p, 'latin1') : Buffer.from(p),
    ),
  );

const PNG = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'rest');
const PE = bytes('MZ', [0x90, 0x00, 0x03]);

describe('FR-004 detected type governs uploads', () => {
  it.each([
    [PNG, 'image/png'],
    [bytes([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'],
    [bytes('GIF89a..'), 'image/gif'],
    [bytes('RIFF', [0, 0, 0, 0], 'WEBP'), 'image/webp'],
    [bytes('RIFF', [0, 0, 0, 0], 'WAVE'), 'audio/wav'],
    [bytes('%PDF-1.7'), 'application/pdf'],
    [bytes([0x50, 0x4b, 0x03, 0x04]), 'application/zip'],
    [
      bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
      'application/x-ole-storage',
    ],
    [bytes([0, 0, 0, 0x18], 'ftypmp42'), 'video/mp4'],
    [bytes('ID3...'), 'audio/mpeg'],
    [bytes([0xff, 0xfb, 0x90]), 'audio/mpeg'],
    [bytes([0xff, 0xf3]), 'audio/mpeg'],
    [bytes([0xff, 0xf2]), 'audio/mpeg'],
    [bytes('OggS'), 'audio/ogg'],
    [bytes([0x1a, 0x45, 0xdf, 0xa3]), 'video/webm'],
    [PE, 'application/x-msdownload'],
    [bytes([0x7f, 0x45, 0x4c, 0x46]), 'application/x-elf'],
    [bytes([0xcf, 0xfa, 0xed, 0xfe]), 'application/x-mach-binary'],
    [bytes('#!/bin/sh'), 'text/x-shellscript'],
    [bytes([0x00, 0x61, 0x73, 0x6d]), 'application/wasm'],
    [Buffer.from('\ufeff  <svg onload=alert(1)>', 'utf8'), 'text/html'],
    [bytes('<!DOCTYPE html><p>'), 'text/html'],
    [bytes('<?xml version="1.0"?>'), 'text/html'],
    [bytes('name,score\nA,1\n'), 'text/plain'],
    [bytes([0x00, 0x01, 0x02, 0x03]), 'application/octet-stream'],
    [bytes([0xc3, 0x28]), 'application/octet-stream'],
  ])('detects %#', (buf, mime) => {
    expect(detectContentType(buf)).toBe(mime);
  });

  it('treats a long valid UTF-8 text sample as text', () => {
    expect(detectContentType(Buffer.from('é'.repeat(3000), 'utf8'))).toBe(
      'text/plain',
    );
  });

  it('rejects a mislabeled executable whatever the label', () => {
    expect(classifyUpload('image/png', PE)).toEqual({
      disposition: 'reject',
      detectedMime: 'application/x-msdownload',
      reason: 'executable_content',
    });
  });

  it('stores markup disguised as an image only as the non-rendering octet-stream', () => {
    expect(classifyUpload('image/png', bytes('<svg/onload=x>'))).toEqual({
      disposition: 'accept',
      detectedMime: 'text/html',
      storedMime: 'application/octet-stream',
      neutralized: 'script_capable_markup',
    });
  });

  it('rejects unknown content and a label whose family disagrees with the detected type', () => {
    expect(classifyUpload('application/pdf', bytes([0, 1, 2]))).toMatchObject({
      disposition: 'reject',
      reason: 'unknown_type',
    });
    expect(classifyUpload('image/jpeg', PNG)).toMatchObject({
      disposition: 'reject',
      reason: 'type_mismatch',
    });
    expect(classifyUpload(undefined, PNG)).toMatchObject({
      disposition: 'reject',
      reason: 'type_mismatch',
    });
    expect(classifyUpload('text/html', bytes('hello'))).toMatchObject({
      disposition: 'reject',
      reason: 'type_mismatch',
    });
  });

  it('rejects empty content', () => {
    expect(classifyUpload('image/png', Buffer.alloc(0))).toMatchObject({
      disposition: 'reject',
      reason: 'empty',
    });
    expect(classifyUpload('image/png', undefined)).toMatchObject({
      disposition: 'reject',
      reason: 'empty',
    });
  });

  it.each([
    ['image/png; charset=binary', PNG, 'image/png'],
    ['image/jpg', bytes([0xff, 0xd8, 0xff]), 'image/jpeg'],
    [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes([0x50, 0x4b, 0x03, 0x04]),
      'application/zip',
    ],
    [
      'application/msword',
      bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
      'application/x-ole-storage',
    ],
    ['text/csv', bytes('a,b\n'), 'text/plain'],
    ['application/json', bytes('{"a":1}'), 'text/plain'],
    ['audio/mp3', bytes('ID3'), 'audio/mpeg'],
    ['video/quicktime', bytes([0, 0, 0, 0x14], 'ftypqt  '), 'video/mp4'],
    ['audio/x-wav', bytes('RIFF', [0, 0, 0, 0], 'WAVE'), 'audio/wav'],
  ])(
    'accepts compatible label %p under the detected type',
    (label, buf, mime) => {
      expect(classifyUpload(label, buf)).toEqual({
        disposition: 'accept',
        detectedMime: mime,
        storedMime: mime,
      });
    },
  );

  it('admitUploadOrThrow returns the stored type or throws 415 without echoing content', () => {
    expect(admitUploadOrThrow({ mimetype: 'image/png', buffer: PNG })).toBe(
      'image/png',
    );
    expect(
      admitUploadOrThrow({ mimetype: 'image/png', buffer: bytes('<html>') }),
    ).toBe('application/octet-stream');
    try {
      admitUploadOrThrow({ mimetype: 'image/png', buffer: PE });
      throw new Error('expected rejection');
    } catch (e) {
      const err = e as {
        getStatus: () => number;
        getResponse: () => { code: string };
      };
      expect(err.getStatus()).toBe(415);
      expect(err.getResponse().code).toBe('SECURITY.CONTENT_TYPE.UNSUPPORTED');
    }
  });
});
