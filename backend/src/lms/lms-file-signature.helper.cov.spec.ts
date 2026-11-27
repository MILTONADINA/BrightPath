import {
  declaredFileCategory,
  isExecutableSignature,
  sniffFileFamily,
} from './lms-file-signature.helper';

const bytes = (...n: number[]) => Uint8Array.from(n);

describe('lms file signatures', () => {
  it('detects executable signatures and ignores short buffers', () => {
    expect(isExecutableSignature(bytes(0x4d, 0x5a))).toBe(true);
    expect(isExecutableSignature(bytes(0x23, 0x21))).toBe(true);
    expect(isExecutableSignature(bytes(0x7f, 0x45))).toBe(false);
    expect(isExecutableSignature(bytes(1, 2, 3, 4))).toBe(false);
  });

  it('sniffs each approved family and returns null otherwise', () => {
    expect(sniffFileFamily(bytes(0x25, 0x50, 0x44, 0x46, 0x2d))).toBe('pdf');
    expect(sniffFileFamily(bytes(0xff, 0xd8, 0xff))).toBe('jpeg');
    expect(
      sniffFileFamily(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
    ).toBe('png');
    expect(sniffFileFamily(bytes(0x47, 0x49, 0x46, 0x38, 0x37, 0x61))).toBe(
      'gif',
    );
    expect(sniffFileFamily(bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61))).toBe(
      'gif',
    );
    const webp = bytes(
      0x52,
      0x49,
      0x46,
      0x46,
      0,
      0,
      0,
      0,
      0x57,
      0x45,
      0x42,
      0x50,
    );
    expect(sniffFileFamily(webp)).toBe('webp');
    expect(
      sniffFileFamily(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 1, 2, 3, 4)),
    ).toBeNull();
    expect(
      sniffFileFamily(bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)),
    ).toBe('ole2');
    expect(sniffFileFamily(bytes(0x50, 0x4b, 0x03, 0x04))).toBe('ooxml');
    expect(sniffFileFamily(bytes(0))).toBeNull();
  });

  it('agrees on extension and mime, else null', () => {
    expect(declaredFileCategory('notes.PDF', ' application/pdf ')).toBe('pdf');
    expect(declaredFileCategory('notes', 'application/pdf')).toBeNull();
    expect(declaredFileCategory('.pdf', 'application/pdf')).toBeNull();
    expect(declaredFileCategory('a.jpg', 'image/png')).toBeNull();
    expect(
      declaredFileCategory(
        'a.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ).toBe('docx');
  });
});
