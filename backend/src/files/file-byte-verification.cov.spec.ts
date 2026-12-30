import {
  detectSignature,
  signatureMatchesDeclaredType,
  verifyStagedObject,
} from './file-byte-verification.helper';

const hex = (h: string, pad = 0) =>
  Buffer.concat([Buffer.from(h, 'hex'), Buffer.alloc(pad)]);

describe('detectSignature', () => {
  it.each([
    ['25504446', 'application/pdf'],
    ['89504e470d0a1a0a', 'image/png'],
    ['ffd8ff', 'image/jpeg'],
    ['47494638', 'image/gif'],
    ['504b0304', 'application/zip'],
    ['d0cf11e0a1b11ae1', 'application/x-ole-storage'],
  ])('recognises %s', (h, type) => {
    expect(detectSignature(hex(h, 4))).toBe(type);
  });

  it('recognises webp only with the WEBP marker at offset 8', () => {
    const webp = Buffer.concat([
      hex('52494646'),
      Buffer.alloc(4),
      hex('57454250'),
    ]);
    expect(detectSignature(webp)).toBe('image/webp');
    expect(detectSignature(hex('52494646', 12))).toBeNull();
  });

  it('returns null for unknown or too-short content', () => {
    expect(detectSignature(Buffer.from('plain text'))).toBeNull();
    expect(detectSignature(Buffer.alloc(0))).toBeNull();
  });
});

describe('signatureMatchesDeclaredType', () => {
  it('requires a detected container that can carry the declared type', () => {
    expect(signatureMatchesDeclaredType(null, 'application/pdf')).toBe(false);
    expect(signatureMatchesDeclaredType('image/png', 'image/png')).toBe(true);
    expect(signatureMatchesDeclaredType('image/png', 'image/jpeg')).toBe(false);
    expect(
      signatureMatchesDeclaredType(
        'application/zip',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ).toBe(true);
    expect(
      signatureMatchesDeclaredType('application/zip', 'application/pdf'),
    ).toBe(false);
    expect(
      signatureMatchesDeclaredType(
        'application/x-ole-storage',
        'application/msword',
      ),
    ).toBe(true);
    expect(
      signatureMatchesDeclaredType(
        'application/x-ole-storage',
        'application/pdf',
      ),
    ).toBe(false);
  });
});

describe('verifyStagedObject', () => {
  const pdf = Buffer.from('%PDF-1.7 body');
  it('reports a missing object, size mismatch and signature mismatch', () => {
    expect(
      verifyStagedObject(null, { sizeBytes: 1, mimeType: 'application/pdf' }),
    ).toEqual({ ok: false, reason: 'OBJECT_MISSING' });
    expect(
      verifyStagedObject(
        { version: 'v', bytes: pdf },
        { sizeBytes: 1, mimeType: 'application/pdf' },
      ),
    ).toEqual({ ok: false, reason: 'SIZE_MISMATCH' });
    expect(
      verifyStagedObject(
        { version: 'v', bytes: pdf },
        { sizeBytes: BigInt(pdf.length), mimeType: 'image/png' },
      ),
    ).toEqual({ ok: false, reason: 'SIGNATURE_MISMATCH' });
  });

  it('returns digest, byte count, versioned signature and provider version on success', () => {
    const r = verifyStagedObject(
      { version: 'v9', bytes: pdf },
      { sizeBytes: pdf.length, mimeType: 'application/pdf' },
    );
    expect(r).toMatchObject({
      ok: true,
      verified: {
        bytes: pdf.length,
        signature: 'sig-v1:application/pdf',
        version: 'v9',
        digest: expect.stringMatching(/^[0-9a-f]{64}$/),
      },
    });
  });
});
