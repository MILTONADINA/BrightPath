import { inspectObjectBytes, isScriptBearing } from './file-inspection.helper';

/**
 * INV-STORAGE-004 `sig-v1`: every allow-listed MIME type has a positive
 * signature case and a confusion case; every rejection reason is reachable.
 */
describe('inspectObjectBytes (sig-v1)', () => {
  const bytes = (...values: Array<number | string>): Uint8Array =>
    Uint8Array.from(
      values.flatMap((v) =>
        typeof v === 'string' ? [...v].map((c) => c.charCodeAt(0)) : [v],
      ),
    );

  const clean = { verdict: 'clean' };

  it.each([
    ['application/pdf', bytes('%PDF-1.7\n%')],
    ['image/jpeg', bytes(0xff, 0xd8, 0xff, 0xe0, 0x00)],
    ['image/png', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0)],
    ['image/gif', bytes('GIF87a', 0)],
    ['image/gif', bytes('GIF89a', 0)],
    ['image/webp', bytes('RIFF', 1, 2, 3, 4, 'WEBPVP8 ')],
    [
      'application/msword',
      bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1),
    ],
    [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes(0x50, 0x4b, 0x03, 0x04, 0),
    ],
    [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      bytes(0x50, 0x4b, 0x03, 0x04, 0),
    ],
    [
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      bytes(0x50, 0x4b, 0x03, 0x04, 0),
    ],
  ])('accepts a genuine %s object', (mime, leading) => {
    expect(inspectObjectBytes(leading, mime)).toEqual(clean);
  });

  it('matches the stored MIME type case-insensitively', () => {
    expect(inspectObjectBytes(bytes('%PDF-1.4'), 'Application/PDF')).toEqual(
      clean,
    );
  });

  it('rejects an empty object before any signature check', () => {
    expect(inspectObjectBytes(new Uint8Array(0), 'image/png')).toEqual({
      verdict: 'rejected',
      reason: 'empty-object',
    });
  });

  it('rejects content-type confusion: bytes that are not the stored type', () => {
    expect(inspectObjectBytes(bytes('%PDF-1.4'), 'image/png')).toEqual({
      verdict: 'rejected',
      reason: 'signature-mismatch',
    });
    // RIFF without the WEBP form tag is not a WebP image.
    expect(
      inspectObjectBytes(bytes('RIFF', 1, 2, 3, 4, 'WAVE'), 'image/webp'),
    ).toEqual({ verdict: 'rejected', reason: 'signature-mismatch' });
    // A truncated prefix never matches.
    expect(inspectObjectBytes(bytes(0xff, 0xd8), 'image/jpeg')).toEqual({
      verdict: 'rejected',
      reason: 'signature-mismatch',
    });
  });

  it('rejects a MIME type sig-v1 has no signature for, even if storage recorded it', () => {
    expect(
      inspectObjectBytes(bytes('anything'), 'application/octet-stream'),
    ).toEqual({ verdict: 'rejected', reason: 'unsupported-type' });
  });

  it.each([
    ['<svg xmlns="http://www.w3.org/2000/svg">', 'image/png'],
    ['<?xml version="1.0"?><svg>', 'image/png'],
    ['<!DOCTYPE html><html>', 'application/pdf'],
    ['<HTML><body>', 'image/jpeg'],
    ['<script>alert(1)</script>', 'image/gif'],
    ['﻿  \n<iframe src=x>', 'image/webp'],
    ['   <body onload=x>', 'application/pdf'],
  ])(
    'rejects script-bearing markup %j whatever type storage recorded',
    (markup, mime) => {
      const leading = Uint8Array.from(Buffer.from(markup, 'utf8'));
      expect(isScriptBearing(leading)).toBe(true);
      expect(inspectObjectBytes(leading, mime)).toEqual({
        verdict: 'rejected',
        reason: 'script-bearing-content',
      });
    },
  );

  it('does not treat a real PDF or a leading BOM alone as script-bearing', () => {
    expect(isScriptBearing(bytes('%PDF-1.7'))).toBe(false);
    expect(isScriptBearing(bytes(0xef, 0xbb, 0xbf))).toBe(false);
    expect(isScriptBearing(new Uint8Array(0))).toBe(false);
  });
});
