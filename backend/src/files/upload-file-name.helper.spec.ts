import {
  downloadDispositionName,
  normalizeUploadDisplayName,
  storageExtension,
  UPLOAD_FILE_NAME_MAX_LENGTH,
  UPLOAD_FILE_NAME_PATTERN,
} from './upload-file-name.helper';
import { buildSignedUrlOptions } from './path-safety.helper';
import { FileCategory } from './dto';

/** Names real users upload every day; each one used to fail at step one. */
const EVERYDAY_NAMES = [
  'essay.pdf',
  'Essay (1).pdf',
  "John's essay.docx",
  'Résumé.pdf',
  'Report, final.pdf',
  'Q&A notes.pdf',
  'chapter#2.pdf',
  'Lecture 1: Introduction.pptx',
  '50% done [draft].docx',
  'ጽሑፍ.pdf',
  'تقرير الواجب.pdf',
  'Kazi ya nyumbani – Hisabati.pdf',
  '数学作业.png',
];

/**
 * What storage-js 2.111.0 does to a `download` value (URLSearchParams, then
 * encodeURI over the whole URL) and what the provider's query parser hands
 * back. A disposition name is transport-safe when this returns it unchanged.
 */
function providerSeesDownload(name: string): string | null {
  const query = new URLSearchParams();
  query.set('download', name);
  const signed = encodeURI(
    `https://provider.test/storage/v1/object/sign/uploads/t/a.pdf?token=x&${query.toString()}`,
  );
  return new URL(signed).searchParams.get('download');
}

describe('INV-STORAGE-007 upload file names', () => {
  describe('UPLOAD_FILE_NAME_PATTERN (what the reservation refuses)', () => {
    it.each(EVERYDAY_NAMES)('admits the everyday name %p', (name) => {
      expect(UPLOAD_FILE_NAME_PATTERN.test(name)).toBe(true);
    });

    it.each([
      ['a slash', 'a/b.pdf'],
      ['a backslash', 'a\\b.pdf'],
      ['NUL', 'a\u0000b.pdf'],
      ['a newline', 'line\nbreak.pdf'],
      ['a tab', 'tab\t.pdf'],
      ['DEL', 'a\u007fb.pdf'],
      ['a C1 control (NEL)', 'a\u0085b.pdf'],
      ['nothing', ''],
    ])('refuses a name containing %s', (_label, name) => {
      expect(UPLOAD_FILE_NAME_PATTERN.test(name)).toBe(false);
    });
  });

  describe('normalizeUploadDisplayName (the persisted display name)', () => {
    it.each(EVERYDAY_NAMES)(
      'keeps the everyday name %p as the user sees it',
      (name) => {
        expect(normalizeUploadDisplayName(name)).toBe(name);
      },
    );

    it('composes decomposed accents (NFC) so one name has one spelling', () => {
      expect(normalizeUploadDisplayName('Résumé.pdf')).toBe('Résumé.pdf');
    });

    it('removes bidirectional overrides that would disguise the extension', () => {
      // Displayed as "evilexe.pdf" if the override survived.
      expect(normalizeUploadDisplayName('evil\u202Efdp.exe')).toBe(
        'evilfdp.exe',
      );
      expect(
        normalizeUploadDisplayName('\u2066a\u2069\u200B\u200E\uFEFFb.pdf'),
      ).toBe('ab.pdf');
    });

    it('keeps the zero-width joiner and non-joiner several scripts spell with', () => {
      const name = 'क्\u200Dष می\u200Cخواهم.pdf';
      expect(normalizeUploadDisplayName(name)).toBe(name);
    });

    it('removes control characters and collapses whitespace runs', () => {
      expect(normalizeUploadDisplayName('  My \u00A0 essay\t.pdf ')).toBe(
        'My essay.pdf',
      );
    });

    it.each([
      ['___', 'file'],
      ['...', 'file'],
      ['   ', 'file'],
      ['.pdf', 'file.pdf'],
      ['(  ).PDF', 'file.PDF'],
    ])('falls back to a readable name for %p', (raw, expected) => {
      expect(normalizeUploadDisplayName(raw)).toBe(expected);
    });

    it('bounds the name while keeping a valid extension', () => {
      const result = normalizeUploadDisplayName(`${'a'.repeat(300)}.pdf`);
      expect(Array.from(result)).toHaveLength(UPLOAD_FILE_NAME_MAX_LENGTH);
      expect(result.endsWith('a.pdf')).toBe(true);
    });

    it.each(['\u{20000}', '\u{1F600}'])(
      'bounds by code point and never splits the surrogate pair %p',
      (character) => {
        const result = normalizeUploadDisplayName(
          `${character.repeat(300)}.pdf`,
        );
        expect(Array.from(result)).toHaveLength(UPLOAD_FILE_NAME_MAX_LENGTH);
        expect(result.endsWith(`${character}.pdf`)).toBe(true);
        expect(result).not.toMatch(
          /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/,
        );
      },
    );

    it('keeps a name made of symbols a person can recognize', () => {
      expect(normalizeUploadDisplayName('\u{1F389} \u2605.pdf')).toBe(
        '\u{1F389} \u2605.pdf',
      );
    });

    it('bounds a name with no valid extension by plain truncation', () => {
      const result = normalizeUploadDisplayName(`${'b'.repeat(300)}.not valid`);
      expect(Array.from(result)).toHaveLength(UPLOAD_FILE_NAME_MAX_LENGTH);
      expect(result).toBe('b'.repeat(UPLOAD_FILE_NAME_MAX_LENGTH));
    });
  });

  describe('storageExtension (the only client-derived part of a key)', () => {
    it.each([
      ['Essay (1).pdf', 'pdf'],
      ['Photo.JPG', 'jpg'],
      ['archive.tar.gz', 'gz'],
      ['ጽሑፍ.pdf', 'pdf'],
      [`x.${'a'.repeat(16)}`, 'a'.repeat(16)],
    ])('keeps the ASCII-alphanumeric extension of %p', (name, expected) => {
      expect(storageExtension(name)).toBe(expected);
    });

    it.each([
      'noext',
      'trailingdot.',
      'x.p df',
      'x.p-df',
      'x.pdé',
      `x.${'a'.repeat(17)}`,
      'x.pdf%2F..',
      'x.pdf/../y',
    ])('drops a missing or non-alphanumeric extension from %p', (name) => {
      expect(storageExtension(name)).toBe('');
    });
  });

  describe('downloadDispositionName (what reaches the provider)', () => {
    it.each([
      ['essay.pdf', 'essay.pdf'],
      ['My essay.pdf', 'My essay.pdf'],
      ['Essay (1).pdf', 'Essay _1_.pdf'],
      ['Résumé.pdf', 'Resume.pdf'],
      ['Q&A notes.pdf', 'Q_A notes.pdf'],
      ["John's essay.docx", 'John_s essay.docx'],
      ['ጽሑፍ.pdf', 'file.pdf'],
      ['数学作业 2.png', '_ 2.png'],
    ])('renders %p as %p', (display, expected) => {
      expect(downloadDispositionName(display)).toBe(expected);
    });

    it.each([undefined, null, '', 'ጽሑፍ', '___'])(
      'leaves %p unnamed so the provider uses the object name',
      (display) => {
        expect(downloadDispositionName(display)).toBeUndefined();
      },
    );

    it.each([...EVERYDAY_NAMES, 'a\u202Eb.pdf', `${'x'.repeat(400)}.pdf`])(
      'reaches the provider intact for %p',
      (display) => {
        const name = downloadDispositionName(display);
        if (name === undefined) return;
        expect(name).toMatch(/^[A-Za-z0-9 ._-]+$/);
        expect(name.length).toBeLessThanOrEqual(200);
        expect(providerSeesDownload(name)).toBe(name);
      },
    );

    it('proves the hazard it avoids: an unsafe name arrives percent-garbled', () => {
      expect(providerSeesDownload('Essay (1).pdf')).toBe('Essay %281%29.pdf');
    });
  });

  describe('buildSignedUrlOptions uses the transport-safe name', () => {
    it('names an attachment download with the safe rendering', () => {
      expect(
        buildSignedUrlOptions('Essay (1).pdf', FileCategory.ASSIGNMENT),
      ).toEqual({ download: 'Essay _1_.pdf' });
    });

    it('forces an unnamed download when nothing ASCII-readable is left', () => {
      expect(buildSignedUrlOptions('ጽሑፍ', FileCategory.DOCUMENT)).toEqual({
        download: true,
      });
      expect(buildSignedUrlOptions(undefined, FileCategory.DOCUMENT)).toEqual({
        download: true,
      });
    });

    it('keeps inline categories inline', () => {
      expect(
        buildSignedUrlOptions('Essay (1).jpg', FileCategory.AVATAR),
      ).toBeUndefined();
      expect(buildSignedUrlOptions('x.pdf', null)).toBeUndefined();
    });
  });
});
