import { selectMediaRepresentation } from './graph-lms-offline-media-policy-helper';

describe('offline media selection', () => {
  it('offers the smallest decoder the device reported when the licence is still open', () => {
    const now = new Date('2026-06-01T00:00:00Z');
    const chosen = selectMediaRepresentation(
      [
        {
          id: 'big',
          codec: 'h264',
          container: 'mp4',
          measuredCompatible: true,
          decodeCostOk: true,
          byteSize: 20,
          licenceDownloadAllowed: true,
          privacyDownloadAllowed: true,
          downloadExpiresAt: new Date('2026-07-01T00:00:00Z'),
          storageAuthorityRef: 'store-1',
        },
        {
          id: 'small',
          codec: 'H264',
          container: 'mp4',
          measuredCompatible: true,
          decodeCostOk: true,
          byteSize: 5,
          licenceDownloadAllowed: false,
          privacyDownloadAllowed: true,
          downloadExpiresAt: new Date('2026-07-01T00:00:00Z'),
          storageAuthorityRef: 'store-1',
        },
      ],
      { decoders: ['h264'] },
      'text-1',
      now,
    );
    expect(chosen).toEqual({
      chosenId: 'small',
      downloadOffered: false,
      textAlternativeRef: 'text-1',
    });
  });
});
