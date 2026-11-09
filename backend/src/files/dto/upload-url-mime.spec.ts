import {
  ALLOWED_MIME_TYPES,
  DENIED_MIME_TYPES,
  FileCategory,
  isMimeTypeAllowed,
} from './upload-url.dto';

describe('isMimeTypeAllowed', () => {
  it('the shipped catalogue uses exact types only: a near-miss subtype is refused', () => {
    expect(isMimeTypeAllowed('image/png', FileCategory.AVATAR)).toBe(true);
    expect(isMimeTypeAllowed('image/svg+xml', FileCategory.AVATAR)).toBe(false);
    expect(isMimeTypeAllowed('application/pdf', FileCategory.AVATAR)).toBe(
      false,
    );
  });

  describe('wildcard patterns (matcher contract; the catalogue is swapped for the test)', () => {
    const original = ALLOWED_MIME_TYPES[FileCategory.AVATAR];
    beforeEach(() => {
      ALLOWED_MIME_TYPES[FileCategory.AVATAR] = ['image/*'];
    });
    afterEach(() => {
      ALLOWED_MIME_TYPES[FileCategory.AVATAR] = original;
    });

    it('admits any subtype of the named top-level type but no other top-level type', () => {
      expect(isMimeTypeAllowed('image/avif', FileCategory.AVATAR)).toBe(true);
      expect(
        isMimeTypeAllowed('application/x-msdownload', FileCategory.AVATAR),
      ).toBe(false);
      expect(isMimeTypeAllowed('imagefake/png', FileCategory.AVATAR)).toBe(
        false,
      );
    });

    it('a denied type stays denied even when a wildcard would match it', () => {
      const deniedImage = DENIED_MIME_TYPES.find((t) => t.startsWith('image/'));
      if (deniedImage)
        expect(isMimeTypeAllowed(deniedImage, FileCategory.AVATAR)).toBe(false);
      for (const t of DENIED_MIME_TYPES)
        expect(isMimeTypeAllowed(t, FileCategory.AVATAR)).toBe(false);
    });
  });
});
