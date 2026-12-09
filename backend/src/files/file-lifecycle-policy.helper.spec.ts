import { readFileSync } from 'fs';
import { SIGNED_DOWNLOAD_TTL_SECONDS } from './files-download.helper';
import { join } from 'path';
import { FilesStorageService } from './files-storage.service';
import {
  READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS,
  RESUMABLE_TRANSFER_AVAILABLE,
  attachRefusal,
  nextState,
  promotionRefusal,
  readCapabilityDisclosure,
  readable,
} from './file-lifecycle-policy.helper';

const confirmed = {
  state: 'QUARANTINED' as const,
  confirmed_hash: 'a'.repeat(64),
  confirmed_version: 'v1',
};
const promoted = { sha256: 'a'.repeat(64), version: 'v1', immutable: true };

describe('FR-008 reservation -> quarantine -> scan -> attach', () => {
  it('confirm moves RESERVED to QUARANTINED only', () => {
    expect(nextState('RESERVED', 'confirm')).toBe('QUARANTINED');
    expect(nextState('USABLE', 'confirm')).toBe('transition_not_allowed');
  });
  it('scan resolves a QUARANTINED object to USABLE or REJECTED only', () => {
    expect(nextState('QUARANTINED', 'promote')).toBe('USABLE');
    expect(nextState('QUARANTINED', 'reject')).toBe('REJECTED');
    expect(nextState('REJECTED', 'promote')).toBe('transition_not_allowed');
    expect(nextState('RESERVED', 'promote')).toBe('transition_not_allowed');
  });
  it('attach requires USABLE', () => {
    expect(attachRefusal({ ...confirmed, state: 'USABLE' })).toBeNull();
    expect(attachRefusal(confirmed)).toBe('transition_not_allowed');
    expect(attachRefusal({ ...confirmed, state: 'REJECTED' })).toBe(
      'transition_not_allowed',
    );
  });
  it('only USABLE is readable', () => {
    expect(readable('USABLE')).toBe(true);
    expect(readable('QUARANTINED')).toBe(false);
  });
});

describe('FR-009 / US-73.3 staging overwrite cannot become usable (BP-BLUEPRINT-0446-AC-001)', () => {
  it('the exact immutable promoted bytes with a clean scan promote', () => {
    expect(promotionRefusal(confirmed, promoted, true)).toBeNull();
  });
  it.each([
    [
      'overwritten bytes',
      { ...promoted, sha256: 'b'.repeat(64) },
      'hash_mismatch',
    ],
    [
      'a mutable staging object',
      { ...promoted, immutable: false },
      'version_not_immutable',
    ],
    ['a replaced version', { ...promoted, version: 'v2' }, 'version_mismatch'],
    ['an unhashed object', { ...promoted, sha256: null }, 'hash_missing'],
  ])('%s stays quarantined', (_l, p, reason) => {
    expect(promotionRefusal(confirmed, p, true)).toBe(reason);
  });
  it('a dirty scan cannot promote', () => {
    expect(promotionRefusal(confirmed, promoted, false)).toBe('scan_not_clean');
  });
  it('resumable/TUS transfer stays unavailable while API-FILE-002 is open', () => {
    expect(RESUMABLE_TRANSFER_AVAILABLE).toBe(false);
  });
});

describe('FR-010 explicit residual read-capability lifetime', () => {
  it('states a bounded, non-recallable lifetime', () => {
    const at = new Date('2026-11-10T12:00:00Z');
    expect(readCapabilityDisclosure(at)).toEqual({
      expires_at: '2026-11-10T13:00:00.000Z',
      residual_lifetime_seconds: READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS,
      recallable: false,
    });
    expect(READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS).toBeLessThanOrEqual(3600);
  });
});

describe('FR-010 the guarded read mints URLs with the stated lifetime', () => {
  it('files-storage.service signs downloads for exactly the residual lifetime', () => {
    const src = readFileSync(
      join(__dirname, 'files-storage.service.ts'),
      'utf8',
    );
    // The TTL now lives in files-download.helper, derived from the policy
    // constant; the storage service must sign with exactly that value.
    expect(SIGNED_DOWNLOAD_TTL_SECONDS).toBe(
      READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS,
    );
    expect(SIGNED_DOWNLOAD_TTL_SECONDS).toBe(3600);
    expect(src).toMatch(
      /\.createSignedUrl\(\s*[^,]+,\s*SIGNED_DOWNLOAD_TTL_SECONDS\s*[,)]/,
    );
  });

  it('behaviour: getSignedDownloadUrl asks the store for exactly the residual lifetime and no link on refusal', async () => {
    const createSignedUrl = jest
      .fn()
      .mockResolvedValueOnce({
        data: { signedUrl: 'https://signed.example/a' },
        error: null,
      })
      .mockResolvedValueOnce({ data: null, error: { message: 'denied' } });
    const from = jest.fn().mockReturnValue({ createSignedUrl });
    const supabase = { getClient: () => ({ storage: { from } }) };
    const storage = new FilesStorageService(supabase as never, {} as never);
    await expect(
      storage.getSignedDownloadUrl(
        'tenant/a.pdf',
        'a.pdf',
        'document',
        'file-promoted',
      ),
    ).resolves.toBe('https://signed.example/a');
    expect(from).toHaveBeenCalledWith('file-promoted');
    expect(createSignedUrl.mock.calls[0][0]).toBe('tenant/a.pdf');
    expect(createSignedUrl.mock.calls[0][1]).toBe(
      READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS,
    );
    await expect(
      storage.getSignedDownloadUrl('tenant/b.pdf'),
    ).resolves.toBeUndefined();
    expect(createSignedUrl.mock.calls[1][1]).toBe(
      READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS,
    );
  });
});
