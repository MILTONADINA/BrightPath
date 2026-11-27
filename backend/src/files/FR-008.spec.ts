import type { FileResponseDto } from './dto/file-response.dto';
import { quarantinedConfirmation } from './files-download.helper';

const base = {
  id: 'f-1',
  signedUrl: 'https://storage.example/signed',
  residualLifetimeSeconds: 60,
  expiresAt: '2026-11-12T00:01:00.000Z',
} as unknown as FileResponseDto;

/** FR-008: a confirmation never yields a usable object or a read capability. */
describe('FR-008 upload confirmation is quarantine-first', () => {
  it('strips any signed URL and its disclosure from a quarantined confirmation', () => {
    const out = quarantinedConfirmation({
      ...base,
      lifecycleState: 'QUARANTINED',
    } as FileResponseDto);
    expect(out.lifecycleState).toBe('QUARANTINED');
    expect(out.signedUrl).toBeUndefined();
    expect(out.residualLifetimeSeconds).toBeNull();
    expect(out.expiresAt).toBeNull();
  });

  it('refuses a confirmation replay that would report a usable file', () => {
    expect(() =>
      quarantinedConfirmation({
        ...base,
        lifecycleState: 'USABLE',
      } as FileResponseDto),
    ).toThrow('A confirmation never yields a usable file');
  });
});
