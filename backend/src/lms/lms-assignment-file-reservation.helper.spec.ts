import {
  assertLmsFileAttachable,
  assertLmsFilePayloadAttachable,
  assertLmsFileReservation,
  LMS_DORMANT_FILE_POLICY,
  nextLmsFileObjectState,
  type LmsFileObjectEvent,
  type LmsFileObjectState,
  type LmsFileReservationRequest,
} from './lms-assignment-file-reservation.helper';
import { LMS_FILE_PROFILE_DISABLED } from './lms-assignment-file-profile';
import {
  LMS_FILE_POLICY_MAX_BYTES,
  type LmsFilePolicyInput,
} from './lms-assignment-policy.helper';

const ENABLED = { filePurposesEnabled: true };
const PDF = Uint8Array.from(Buffer.from('%PDF-1.7\n'));
const POLICY: LmsFilePolicyInput = {
  allowed_categories: ['pdf', 'png', 'docx'],
  max_files: 2,
  max_bytes: 1024 * 1024,
  accessibility_text_required: true,
  transfer_mode: 'reserved_upload',
};

function request(
  over: Partial<LmsFileReservationRequest> = {},
): LmsFileReservationRequest {
  return {
    declared_name: 'essay.pdf',
    declared_mime: 'application/pdf',
    byte_size: 2048,
    leading_bytes: PDF,
    accepted_count: 0,
    accessibility_text: 'A two-page essay on rainfall.',
    transfer_mode: 'reserved_upload',
    ...over,
  };
}

const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
    return undefined;
  } catch (e) {
    return (e as { code?: string }).code;
  }
};

const EXECUTABLES: Array<[string, number[]]> = [
  ['MZ (Windows PE)', [0x4d, 0x5a, 0x90, 0x00]],
  ['ELF', [0x7f, 0x45, 0x4c, 0x46, 0x02]],
  ['Mach-O 64', [0xcf, 0xfa, 0xed, 0xfe]],
  ['Mach-O fat', [0xca, 0xfe, 0xba, 0xbe]],
  ['#! script', [0x23, 0x21, 0x2f, 0x62, 0x69, 0x6e]],
];

describe('FR-003 / US-65.3 file reservation enforcement (BP-BLUEPRINT-0636-AC-001)', () => {
  it('FR-003: the shipped profile denies every reservation before any check', () => {
    for (const profile of [undefined, LMS_FILE_PROFILE_DISABLED]) {
      expect(
        codeOf(() => assertLmsFileReservation(profile, POLICY, request())),
      ).toBe('RELEASE.OPERATION.DISABLED');
      // Even an invalid request gets the disabled-operation denial, not a validation leak.
      expect(
        codeOf(() =>
          assertLmsFileReservation(profile, null, request({ byte_size: -1 })),
        ),
      ).toBe('RELEASE.OPERATION.DISABLED');
    }
  });

  it('FR-003: a valid file under the bound policy is reserved with its sniffed category', () => {
    expect(assertLmsFileReservation(ENABLED, POLICY, request())).toEqual({
      category: 'pdf',
    });
  });

  it.each(EXECUTABLES)(
    'US-65.3: an executable (%s) renamed to .pdf is refused by its signature',
    (_label, bytes) => {
      expect(
        codeOf(() =>
          assertLmsFileReservation(
            ENABLED,
            POLICY,
            request({ leading_bytes: Uint8Array.from(bytes) }),
          ),
        ),
      ).toBe('FILE.TYPE_NOT_ALLOWED');
    },
  );

  it('US-65.3: a signature that does not match the declared extension or type is refused', () => {
    const png = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    for (const over of [
      { leading_bytes: png }, // png bytes declared as pdf
      { declared_mime: 'image/png' }, // extension and type disagree
      { declared_name: 'essay' }, // no extension
      { leading_bytes: Uint8Array.from(Buffer.from('plain text')) }, // no signature
      {
        declared_name: 'sheet.xlsx',
        declared_mime:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        leading_bytes: Uint8Array.from([0x50, 0x4b, 0x03, 0x04]),
      }, // a real category, but not one this policy allows
    ]) {
      expect(
        codeOf(() => assertLmsFileReservation(ENABLED, POLICY, request(over))),
      ).toBe('FILE.TYPE_NOT_ALLOWED');
    }
  });

  it('US-65.3: an over-limit file is refused, and the never-widened ceiling caps a wider policy', () => {
    expect(
      codeOf(() =>
        assertLmsFileReservation(
          ENABLED,
          POLICY,
          request({ byte_size: 1024 * 1024 + 1 }),
        ),
      ),
    ).toBe('FILE.SIZE_EXCEEDED');
    const wide = { ...POLICY, max_bytes: LMS_FILE_POLICY_MAX_BYTES * 4 };
    expect(
      codeOf(() =>
        assertLmsFileReservation(
          ENABLED,
          wide,
          request({ byte_size: LMS_FILE_POLICY_MAX_BYTES + 1 }),
        ),
      ),
    ).toBe('FILE.SIZE_EXCEEDED');
    // Size is checked before the signature: an oversized executable reports the size.
    expect(
      codeOf(() =>
        assertLmsFileReservation(
          ENABLED,
          POLICY,
          request({
            byte_size: 1024 * 1024 + 1,
            leading_bytes: Uint8Array.from([0x4d, 0x5a]),
          }),
        ),
      ),
    ).toBe('FILE.SIZE_EXCEEDED');
    // A policy with no byte limit refuses (deny by default).
    const { max_bytes: _omit, ...noLimit } = POLICY;
    expect(
      codeOf(() => assertLmsFileReservation(ENABLED, noLimit, request())),
    ).toBe('FILE.SIZE_EXCEEDED');
  });

  it('US-65.3: the count limit refuses a file beyond max_files', () => {
    expect(
      assertLmsFileReservation(ENABLED, POLICY, request({ accepted_count: 1 })),
    ).toEqual({ category: 'pdf' });
    expect(
      codeOf(() =>
        assertLmsFileReservation(
          ENABLED,
          POLICY,
          request({ accepted_count: 2 }),
        ),
      ),
    ).toBe('FILE.COUNT_EXCEEDED');
  });

  it('US-65.3: missing accessibility text is refused when the policy requires it', () => {
    for (const accessibility_text of [undefined, null, '', '   ']) {
      expect(
        codeOf(() =>
          assertLmsFileReservation(
            ENABLED,
            POLICY,
            request({ accessibility_text }),
          ),
        ),
      ).toBe('FILE.ACCESSIBILITY_TEXT_REQUIRED');
    }
    expect(
      assertLmsFileReservation(
        ENABLED,
        { ...POLICY, accessibility_text_required: false },
        request({ accessibility_text: null }),
      ),
    ).toEqual({ category: 'pdf' });
  });

  it('US-65.3: a transfer mode other than the bound policy mode is refused', () => {
    expect(
      codeOf(() =>
        assertLmsFileReservation(
          ENABLED,
          POLICY,
          request({ transfer_mode: 'direct_put' }),
        ),
      ),
    ).toBe('FILE.TRANSFER_MODE_NOT_ALLOWED');
    // A policy naming an unapproved mode refuses even a matching request.
    expect(
      codeOf(() =>
        assertLmsFileReservation(
          ENABLED,
          { ...POLICY, transfer_mode: 'direct_put' },
          request({ transfer_mode: 'direct_put' }),
        ),
      ),
    ).toBe('FILE.TRANSFER_MODE_NOT_ALLOWED');
  });

  it('US-65.3: an admin, teacher or student role, or an uploader title, grants no exception', () => {
    for (const role of ['admin', 'teacher', 'student', 'principal']) {
      const uploader = { role, title: 'Head of Department' };
      expect(
        codeOf(() =>
          assertLmsFileReservation(
            ENABLED,
            POLICY,
            request({ uploader, leading_bytes: Uint8Array.from([0x4d, 0x5a]) }),
          ),
        ),
      ).toBe('FILE.TYPE_NOT_ALLOWED');
      expect(
        codeOf(() =>
          assertLmsFileReservation(
            ENABLED,
            POLICY,
            request({ uploader, byte_size: 50 * 1024 * 1024 }),
          ),
        ),
      ).toBe('FILE.SIZE_EXCEEDED');
      expect(
        codeOf(() =>
          assertLmsFileReservation(
            LMS_FILE_PROFILE_DISABLED,
            POLICY,
            request({ uploader }),
          ),
        ),
      ).toBe('RELEASE.OPERATION.DISABLED');
    }
  });

  it('FR-003: the dormant default policy carries the unactivated ceilings and the reserved mode', () => {
    expect(LMS_DORMANT_FILE_POLICY).toMatchObject({
      max_bytes: 50 * 1024 * 1024,
      max_files: 10,
      transfer_mode: 'reserved_upload',
    });
    expect(LMS_DORMANT_FILE_POLICY.allowed_categories).toEqual([
      'pdf',
      'jpeg',
      'png',
      'webp',
      'gif',
      'doc',
      'docx',
      'xlsx',
      'pptx',
    ]);
  });

  it('US-65.3: an unaccepted object cannot be attached; only reserved -> transferred -> scanned -> accepted reaches attachable', () => {
    let state: LmsFileObjectState = 'reserved';
    for (const [event, next] of [
      ['transfer_complete', 'transferred'],
      ['scan_clean', 'scanned'],
      ['accept', 'accepted'],
    ] as Array<[LmsFileObjectEvent, LmsFileObjectState]>) {
      expect(codeOf(() => assertLmsFileAttachable(state))).toBe(
        'LMS.ASSIGNMENT.FILE_NOT_USABLE',
      );
      state = nextLmsFileObjectState(state, event);
      expect(state).toBe(next);
    }
    expect(() => assertLmsFileAttachable(state)).not.toThrow();
    // No step may be skipped.
    expect(codeOf(() => nextLmsFileObjectState('reserved', 'accept'))).toBe(
      'FILE.STATE_TRANSITION_INVALID',
    );
    expect(codeOf(() => nextLmsFileObjectState('transferred', 'accept'))).toBe(
      'FILE.STATE_TRANSITION_INVALID',
    );
  });

  it('US-65.3: a scan failure is terminal and never attachable', () => {
    const failed = nextLmsFileObjectState('transferred', 'scan_failed');
    expect(failed).toBe('scan_failed');
    for (const event of [
      'transfer_complete',
      'scan_clean',
      'scan_failed',
      'accept',
    ] as LmsFileObjectEvent[]) {
      expect(codeOf(() => nextLmsFileObjectState(failed, event))).toBe(
        'FILE.STATE_TRANSITION_INVALID',
      );
    }
    expect(codeOf(() => assertLmsFileAttachable(failed))).toBe(
      'LMS.ASSIGNMENT.FILE_NOT_USABLE',
    );
  });

  it('US-65.3: a file payload cannot be attached while no accepted-object registry exists; text and link are unaffected', () => {
    expect(
      codeOf(() => assertLmsFilePayloadAttachable({ payload_type: 'file' })),
      // feature-64 FR-005 L67 / API table L167 and BLUEPRINT L526: attaching a non-USABLE file at submit is LMS.ASSIGNMENT.FILE_NOT_USABLE; FILE.NOT_ACCEPTED stays on the upload-object boundary.
    ).toBe('LMS.ASSIGNMENT.FILE_NOT_USABLE');
    expect(() =>
      assertLmsFilePayloadAttachable({ payload_type: 'text' }),
    ).not.toThrow();
    expect(() =>
      assertLmsFilePayloadAttachable({ payload_type: 'link' }),
    ).not.toThrow();
    expect(() => assertLmsFilePayloadAttachable(null)).not.toThrow();
  });
});
