import {
  FileCustodyEvent,
  FileCustodyState as S,
  isServable,
  resumeFrom,
  transitionFile,
} from './file-custody-state';

describe('FR-014 bytes confirm only to quarantine', () => {
  it('follows RESERVED -> CONFIRMED -> QUARANTINED -> USABLE -> ATTACHED', () => {
    expect(transitionFile(S.RESERVED, 'BYTES_CONFIRMED')).toEqual({
      ok: true,
      state: S.CONFIRMED,
    });
    expect(transitionFile(S.CONFIRMED, 'ENTER_QUARANTINE')).toEqual({
      ok: true,
      state: S.QUARANTINED,
    });
    expect(transitionFile(S.QUARANTINED, 'SCAN_PASSED')).toEqual({
      ok: true,
      state: S.USABLE,
    });
    expect(transitionFile(S.USABLE, 'ATTACHMENT_AUTHORIZED')).toEqual({
      ok: true,
      state: S.ATTACHED,
    });
  });

  it.each<[S, FileCustodyEvent]>([
    [S.RESERVED, 'SCAN_PASSED'],
    [S.RESERVED, 'ATTACHMENT_AUTHORIZED'],
    [S.CONFIRMED, 'SCAN_PASSED'],
    [S.QUARANTINED, 'ATTACHMENT_AUTHORIZED'],
    [S.REJECTED, 'SCAN_PASSED'],
    [S.REJECTED, 'ATTACHMENT_AUTHORIZED'],
  ])('refuses the shortcut %s --%s-->', (from, event) => {
    expect(transitionFile(from, event)).toEqual({
      ok: false,
      reason: 'ILLEGAL_TRANSITION',
    });
  });

  it('a failed scan never becomes usable', () => {
    const rejected = transitionFile(S.QUARANTINED, 'SCAN_FAILED');
    expect(rejected).toEqual({ ok: true, state: S.REJECTED });
    expect(isServable(S.REJECTED)).toBe(false);
    expect(isServable(S.QUARANTINED)).toBe(false);
    expect(isServable(S.CONFIRMED)).toBe(false);
    expect(isServable(S.USABLE)).toBe(true);
  });

  it('a single PUT without a server acknowledgement is not resumable', () => {
    expect(
      resumeFrom(
        { reservationRef: 'r', acknowledgedOffset: 100, totalBytes: 200 },
        null,
      ),
    ).toEqual({
      resumable: false,
      offset: 0,
    });
    expect(resumeFrom(null, 50)).toEqual({ resumable: false, offset: 0 });
  });

  it('resumes from the lower of client and server acknowledged offsets', () => {
    expect(
      resumeFrom(
        { reservationRef: 'r', acknowledgedOffset: 150, totalBytes: 200 },
        100,
      ),
    ).toEqual({
      resumable: true,
      offset: 100,
    });
  });
});
