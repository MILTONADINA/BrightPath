import { Prisma } from '@prisma/client';
import { graphLmsAssignmentModelPolicy as policy } from './graph-lms-assignment-model-policy-helper';
import {
  FILE_POLICY,
  scenario0634,
  scenario0635,
  scenario0636,
  scenario0637,
  scenario0639,
  scenario0640,
  scenario0641,
  VALID_POLICY,
} from '../lms/lms-assignment-model-anchor-scenarios.spec-helper';

const codeOf = (fn: () => unknown) => {
  try {
    fn();
    return undefined;
  } catch (e) {
    const err = e as { code?: string; details?: { reason?: string } };
    return `${err.code}:${err.details?.reason ?? ''}`;
  }
};

const ctx = (filesEnabled = false) => ({
  timezone: 'Africa/Nairobi',
  filesEnabled,
  component: null,
});

const DUE = new Date('2026-11-20T11:00:00Z');
const text = { submission_format: 'text_entry', text_max_chars: 100 };

/**
 * BPB-LMS-ASSIGNMENT-MODEL D2 policy-input boundary (feature 65). Each anchor proves the
 * pure policy inputs of its AC through the facade, then every Gherkin sentence of the AC
 * through the shared scenario over the real services.
 */
describe('graph-lms-assignment-model policy helper', () => {
  it('BP-BLUEPRINT-0634-AC-001: Create an assignment with a cross-school or double anchor', async () => {
    expect(codeOf(() => policy.anchor({}))).toBe(
      'ASSIGNMENT_ANCHOR_INVALID:no_anchor',
    );
    expect(
      codeOf(() =>
        policy.anchor({
          course_offering_id: 'co1',
          class_id: 'cl-7a',
          subject_id: 'sub-physics',
        }),
      ),
    ).toBe('ASSIGNMENT_ANCHOR_INVALID:both_anchors');
    expect(
      policy.anchor({ class_id: 'cl-7a', subject_id: 'sub-maths' }),
    ).toEqual({
      kind: 'class_subject',
      class_id: 'cl-7a',
      subject_id: 'sub-maths',
    });
    await scenario0634();
  });

  it('BP-BLUEPRINT-0635-AC-001: Change the due window or rubric after publication', async () => {
    const bad = policy.policyInputs(
      { ...VALID_POLICY, max_score: '0', appeal_rule_ref: undefined },
      ctx(),
    );
    expect(bad.resolved).toBeNull();
    expect(bad.failing.map((f) => f.input).sort()).toEqual([
      'appeal_rule_ref',
      'max_score',
    ]);
    const ok = policy.policyInputs(VALID_POLICY, ctx());
    expect(ok.failing).toEqual([]);
    expect(ok.resolved?.due_instant.toISOString()).toBe(DUE.toISOString());
    expect(ok.resolved?.max_score).toEqual(new Prisma.Decimal('100'));
    expect(Object.keys(ok.resolved ?? {}).join()).not.toMatch(/penalt|percent/);
    expect(
      codeOf(() => policy.mutableFields({ late_penalty_percent: 10 })),
    ).toBe('ASSIGNMENT_MUTABLE_POLICY_FIELD_FORBIDDEN:');
    await scenario0635();
  });

  it('BP-BLUEPRINT-0636-AC-001: Submit a prohibited file type under an otherwise valid format', async () => {
    const fileInputs = {
      ...VALID_POLICY,
      submission_format: 'file_upload',
      text_max_chars: undefined,
      file_policy: FILE_POLICY,
    };
    expect(policy.policyInputs(fileInputs, ctx(false)).failing).toContainEqual({
      input: 'submission_format',
      reason: 'file_format_disabled',
    });
    expect(policy.policyInputs(fileInputs, ctx(true)).failing).toEqual([]);
    expect(
      policy.policyInputs(
        {
          ...fileInputs,
          file_policy: { ...FILE_POLICY, max_bytes: 60 * 1024 * 1024 },
        },
        ctx(true),
      ).failing,
    ).toContainEqual({
      input: 'file_policy.max_bytes',
      reason: 'exceeds_dormant_ceiling',
    });
    const reserve = (leading: number[], role: string) => () =>
      policy.fileReservation({ filePurposesEnabled: true }, FILE_POLICY, {
        declared_name: 'homework.pdf',
        declared_mime: 'application/pdf',
        byte_size: 4096,
        leading_bytes: Uint8Array.from(leading),
        accepted_count: 0,
        transfer_mode: 'reserved_upload',
        uploader: { role },
      });
    for (const role of ['admin', 'teacher', 'student']) {
      expect(codeOf(reserve([0x7f, 0x45, 0x4c, 0x46], role))).toBe(
        'FILE.TYPE_NOT_ALLOWED:executable_signature',
      );
    }
    expect(
      codeOf(() => policy.fileReservation(undefined, FILE_POLICY, {} as never)),
    ).toBe('RELEASE.OPERATION.DISABLED:');
    expect(
      codeOf(() => policy.filePayloadAttachable({ payload_type: 'file' })),
      // feature-64 FR-005 L67 / API table L167 and BLUEPRINT L526: attaching a non-USABLE file at submit is LMS.ASSIGNMENT.FILE_NOT_USABLE; FILE.NOT_ACCEPTED stays on the upload-object boundary.
    ).toBe('LMS.ASSIGNMENT.FILE_NOT_USABLE:UNKNOWN');
    await scenario0636();
  });

  it('BP-BLUEPRINT-0637-AC-001: Retry a submitted assignment and replace its receipt timestamp', async () => {
    // The device capture time is retained as its own value and never replaces the receipt.
    expect(policy.clientCapturedAt('2026-11-20T07:15:00Z')?.toISOString()).toBe(
      '2026-11-20T07:15:00.000Z',
    );
    expect(policy.clientCapturedAt(undefined)).toBeNull();
    expect(codeOf(() => policy.clientCapturedAt('yesterday'))).toBe(
      'SUBMISSION_PAYLOAD_INVALID:client_capture_invalid',
    );
    // A fact derived from the original receipt instant is the same on every replay.
    const receipt = new Date('2026-11-20T10:30:00Z');
    expect(policy.lateness(receipt, DUE)).toEqual(
      policy.lateness(receipt, DUE),
    );
    await scenario0637();
  });

  it('BP-BLUEPRINT-0639-AC-001: Apply a lateness fact as a mutable before/after penalty score', async () => {
    const fact = policy.lateness(new Date(+DUE + 40 * 60_000), DUE);
    expect(fact).toEqual({ is_late: true, late_by_seconds: 2400 });
    expect(Object.keys(fact).join()).not.toMatch(/score|penalt|percent|deduct/);
    expect(policy.lateness(DUE, DUE)).toEqual({
      is_late: false,
      late_by_seconds: 0,
    });
    await scenario0639();
  });

  it('BP-BLUEPRINT-0640-AC-001: Combine text, file and link under a single-format policy', async () => {
    const competing = {
      text: 'essay',
      file_id: '00000000-0000-4000-8000-000000000640',
      link: 'https://example.org/essay',
    };
    expect(codeOf(() => policy.submissionPayload(competing, text))).toBe(
      'SUBMISSION_PAYLOAD_INVALID:competing_payloads',
    );
    expect(codeOf(() => policy.submissionPayload({}, text))).toBe(
      'SUBMISSION_PAYLOAD_INVALID:empty',
    );
    expect(
      codeOf(() =>
        policy.submissionPayload({ link: 'https://example.org' }, text),
      ),
    ).toBe('SUBMISSION_PAYLOAD_INVALID:wrong_type');
    expect(policy.submissionPayload({ text: 'essay' }, text)).toEqual({
      payload_type: 'text',
      text_content: 'essay',
    });
    await scenario0640();
  });

  it('BP-BLUEPRINT-0641-AC-001: Resubmit or withdraw a learner attempt', async () => {
    // A draft may hold nothing yet; anything it does hold is a valid single payload.
    expect(policy.draftPayload({}, text)).toBeNull();
    expect(policy.draftPayload({ text: 'C2' }, text)).toEqual({
      payload_type: 'text',
      text_content: 'C2',
    });
    await scenario0641();
  });
});
