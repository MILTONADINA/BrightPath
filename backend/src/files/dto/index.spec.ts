import * as exported from './index';

describe('files/dto/index', () => {
  it('re-exports all expected symbols', () => {
    expect(exported.RequestUploadUrlDto).toBeDefined();
    expect(exported.UploadUrlResponseDto).toBeDefined();
    expect(exported.FileCategory).toBeDefined();
    expect(exported.FILE_SIZE_LIMITS).toBeDefined();
    expect(exported.ALLOWED_MIME_TYPES).toBeDefined();
    expect(exported.isMimeTypeAllowed).toBeDefined();
    expect(exported.ConfirmUploadDto).toBeDefined();
    expect(exported.FileResponseDto).toBeDefined();
  });

  it('instantiates all DTO classes via re-export', () => {
    // V8 tracks each re-exported class constructor as a function. Instantiate all of them.
    const upload = new exported.RequestUploadUrlDto();
    expect(upload).toBeInstanceOf(exported.RequestUploadUrlDto);

    const uploadResp = new exported.UploadUrlResponseDto();
    expect(uploadResp).toBeInstanceOf(exported.UploadUrlResponseDto);

    const confirm = new exported.ConfirmUploadDto();
    expect(confirm).toBeInstanceOf(exported.ConfirmUploadDto);

    const fileResp = new exported.FileResponseDto();
    expect(fileResp).toBeInstanceOf(exported.FileResponseDto);

    expect(new exported.DurableProcessReserveFileDto()).toBeInstanceOf(
      exported.DurableProcessReserveFileDto,
    );
    expect(new exported.DurableProcessReacquireFileDto()).toBeInstanceOf(
      exported.DurableProcessReacquireFileDto,
    );
    expect(new exported.DurableProcessFileCapabilityDto()).toBeInstanceOf(
      exported.DurableProcessFileCapabilityDto,
    );
    expect(new exported.DurableProcessFileReservationResponseDto()).toBeInstanceOf(
      exported.DurableProcessFileReservationResponseDto,
    );
    expect(new exported.DurableProcessConfirmFileDto()).toBeInstanceOf(
      exported.DurableProcessConfirmFileDto,
    );
    expect(new exported.DurableProcessConfirmFileResponseDto()).toBeInstanceOf(
      exported.DurableProcessConfirmFileResponseDto,
    );
    expect(new exported.DurableProcessScanResultDto()).toBeInstanceOf(
      exported.DurableProcessScanResultDto,
    );
    expect(new exported.DurableProcessScanResultResponseDto()).toBeInstanceOf(
      exported.DurableProcessScanResultResponseDto,
    );
  });

  it('isMimeTypeAllowed resolves via re-export', () => {
    expect(typeof exported.isMimeTypeAllowed).toBe('function');
    // signature is (mimeType, category)
    expect(
      exported.isMimeTypeAllowed('image/png', exported.FileCategory.AVATAR),
    ).toBe(true);
    expect(
      exported.isMimeTypeAllowed(
        'application/x-foo',
        exported.FileCategory.AVATAR,
      ),
    ).toBe(false);
    // concrete raster type allowed for assignment (wildcard removed)
    expect(
      exported.isMimeTypeAllowed('image/gif', exported.FileCategory.ASSIGNMENT),
    ).toBe(true);
    // SEC: script-bearing image/svg+xml is denied even for assignment
    expect(
      exported.isMimeTypeAllowed(
        'image/svg+xml',
        exported.FileCategory.ASSIGNMENT,
      ),
    ).toBe(false);
    // and an arbitrary unknown image/* subtype no longer slips through
    expect(
      exported.isMimeTypeAllowed(
        'image/anything',
        exported.FileCategory.ASSIGNMENT,
      ),
    ).toBe(false);
  });

  it('FILE_SIZE_LIMITS and ALLOWED_MIME_TYPES are populated', () => {
    expect(exported.FILE_SIZE_LIMITS).toBeDefined();
    expect(exported.ALLOWED_MIME_TYPES).toBeDefined();
    expect(Object.keys(exported.ALLOWED_MIME_TYPES).length).toBeGreaterThan(0);
  });
});
