import { NotFoundException } from '@nestjs/common';
import { LmsAttemptSubmitService } from './lms-attempt-submit.service';
import { LmsAttemptLifecycleService } from './lms-attempt-lifecycle.service';
import { LmsAttemptWithdrawService } from './lms-attempt-withdraw.service';
import { LmsAssignmentAuditService } from './lms-assignment-audit.service';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from './lms-model-fake-prisma.spec-helper';

const DUE = new Date('2026-11-20T11:00:00Z');
const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

function setup(policy: Record<string, unknown> = {}) {
  const { prisma, tables } = buildFakePrisma();
  seedPublishedAssignment(tables, policy);
  return {
    prisma,
    tables,
    submit: new LmsAttemptSubmitService(prisma as never),
    lifecycle: new LmsAttemptLifecycleService(prisma as never),
    withdraw: new LmsAttemptWithdrawService(prisma as never),
    audit: new LmsAssignmentAuditService(prisma as never),
  };
}

const intent = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const idem = (n: number) => `idem-${n}`;
const body = (n: number, extra: Record<string, unknown> = {}) => ({
  intent_id: intent(n),
  text: `answer ${n}`,
  ...extra,
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  beforeEach(() =>
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }),
  );
  afterEach(() => jest.useRealTimers());

  describe('FR-004 attempts and receipts', () => {
    it('FR-004: a submit stores one stable attempt identity with assignment, base and idempotency identifiers and an authoritative receipt', async () => {
      jest.setSystemTime(new Date('2026-11-20T10:30:00Z'));
      const { submit, tables } = setup();
      const out = await submit.submit(
        'u-student',
        'asg-1',
        body(1, { client_captured_at: '2026-11-20T07:15:00Z' }) as never,
        idem(1),
      );
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
      expect(tables.lms_assignment_attempts.rows[0]).toMatchObject({
        tenant_id: 'tenant-1',
        assignment_id: 'asg-1',
        student_id: 'stu-1',
        attempt_no: 1,
        assignment_version: 2,
        base_version: 2,
        policy_version: 1,
        idempotency_key: idem(1),
        intent_id: intent(1),
      });
      expect(tables.lms_assignment_attempts.rows[0].audience_version).toMatch(
        /^enrol:en-1:/,
      );
      // The receipt carries the server instant, the school-local value, the timezone and
      // calendar version, and the device capture time as a distinct value.
      expect(out.receipt).toMatchObject({
        received_at: '2026-11-20T10:30:00.000Z',
        local_value: '2026-11-20T13:30:00',
        tz_name: 'Africa/Nairobi',
        tz_calendar_version: 'tzdata-test/gregory',
        client_captured_at: '2026-11-20T07:15:00.000Z',
      });
      expect(out.attempt.state).toBe('submitted');
      expect(out.version.state).toBe('submitted');
    });

    it('FR-004: the receipt time is the server clock; a client value never replaces it', async () => {
      jest.setSystemTime(new Date('2026-11-20T10:30:00Z'));
      const { submit } = setup();
      const out = await submit.submit(
        'u-student',
        'asg-1',
        body(1, { client_captured_at: '2020-01-01T00:00:00Z' }) as never,
        idem(1),
      );
      expect(out.receipt?.received_at).toBe('2026-11-20T10:30:00.000Z');
      expect(out.receipt?.client_captured_at).toBe('2020-01-01T00:00:00.000Z');
    });

    it('FR-004 / US-65.4: a retry with the same intent returns the first receipt unchanged and creates nothing', async () => {
      const { submit, tables } = setup();
      jest.setSystemTime(new Date('2026-11-20T10:30:00Z'));
      const first = await submit.submit(
        'u-student',
        'asg-1',
        body(1) as never,
        idem(1),
      );
      jest.setSystemTime(new Date('2026-11-20T12:45:00Z'));
      const retry = await submit.submit(
        'u-student',
        'asg-1',
        body(1) as never,
        idem(1),
      );
      expect(retry.receipt).toEqual(first.receipt);
      expect(retry.receipt?.received_at).toBe('2026-11-20T10:30:00.000Z');
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
      expect(tables.lms_attempt_versions.rows).toHaveLength(1);
      expect(tables.lms_submission_receipts.rows).toHaveLength(1);
      expect(tables.lms_lateness_facts.rows).toHaveLength(1);
      expect(tables.audit_logs.rows).toHaveLength(1);
    });

    it('FR-004: two simultaneous submits with the same intent yield one attempt and one receipt', async () => {
      jest.setSystemTime(new Date('2026-11-20T10:30:00Z'));
      const { submit, tables } = setup();
      const [a, b] = await Promise.all([
        submit.submit('u-student', 'asg-1', body(1) as never, idem(1)),
        submit.submit('u-student', 'asg-1', body(1) as never, idem(1)),
      ]);
      expect(a.receipt?.id).toBe(b.receipt?.id);
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
      expect(tables.lms_submission_receipts.rows).toHaveLength(1);
    });

    it('FR-004: the same intent with a different payload is refused as IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST and writes nothing', async () => {
      const { submit, tables } = setup();
      await submit.submit('u-student', 'asg-1', body(1) as never, idem(1));
      const error = await submit
        .submit(
          'u-student',
          'asg-1',
          { ...body(1), text: 'other' } as never,
          idem(1),
        )
        .catch((e) => e);
      expect(error).toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
      expect(error.getStatus()).toBe(409);
      expect(tables.lms_attempt_versions.rows).toHaveLength(1);
    });

    it('US-65.4: two different intents in a single-attempt policy: the second is refused with the existing outcome', async () => {
      const { submit, tables } = setup({ attempts_allowed: 1 });
      await submit.submit('u-student', 'asg-1', body(1) as never, idem(1));
      const error = await submit
        .submit('u-student', 'asg-1', body(2) as never, idem(2))
        .catch((e) => e);
      expect(error).toMatchObject({ code: 'SUBMISSION_ATTEMPTS_EXHAUSTED' });
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
      expect(tables.lms_attempt_versions.rows[0].text_content).toBe('answer 1');
    });

    it('US-65.4: two simultaneous different intents in a single-attempt policy leave exactly one attempt', async () => {
      const { submit, tables } = setup({ attempts_allowed: 1 });
      const results = await Promise.allSettled([
        submit.submit('u-student', 'asg-1', body(1) as never, idem(1)),
        submit.submit('u-student', 'asg-1', body(2) as never, idem(2)),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
      expect(tables.lms_submission_receipts.rows).toHaveLength(1);
    });

    it('FR-004: grading never moves a submission lifecycle state (no result column exists on any submission-side row)', async () => {
      const { submit, tables } = setup();
      await submit.submit('u-student', 'asg-1', body(1) as never, idem(1));
      for (const table of [
        tables.lms_assignment_attempts,
        tables.lms_attempt_versions,
        tables.lms_submission_receipts,
        tables.lms_lateness_facts,
      ]) {
        expect(Object.keys(table.rows[0]).length).toBeGreaterThan(0);
        for (const column of Object.keys(table.rows[0])) {
          expect(column).not.toMatch(/score|grade|graded|feedback|penalt/);
        }
      }
    });
  });

  describe('FR-006 payload', () => {
    it.each([
      ['empty', {}, 'empty'],
      ['whitespace only', { text: '   ' }, 'empty'],
      ['a wrong-type member', { link: 'https://example.org/a' }, 'wrong_type'],
      ['a non-string text', { text: 42 }, 'wrong_type'],
      [
        'competing text and file',
        { text: 'a', file_id: intent(9) },
        'competing_payloads',
      ],
      [
        'competing text, file and link',
        { text: 'a', file_id: intent(9), link: 'https://example.org' },
        'competing_payloads',
      ],
      [
        'text over the policy ceiling',
        { text: 'x'.repeat(101) },
        'text_too_long',
      ],
      ['HTML in plain text', { text: '<b>hi</b>' }, 'html_in_text'],
    ])(
      'FR-006: %s fails before commit with SUBMISSION_PAYLOAD_INVALID',
      async (_n, payload, reason) => {
        const { submit, tables } = setup();
        const error = await submit
          .submit(
            'u-student',
            'asg-1',
            { intent_id: intent(1), ...payload } as never,
            idem(1),
          )
          .catch((e) => e);
        expect(error).toMatchObject({
          code: 'SUBMISSION_PAYLOAD_INVALID',
          details: { reason },
        });
        expect(error.getStatus()).toBe(400);
        // Nothing was committed and the error never echoes the submitted content.
        expect(JSON.stringify(error.getResponse())).not.toContain('<b>');
        expect(tables.lms_assignment_attempts.rows).toHaveLength(0);
        expect(tables.lms_attempt_versions.rows).toHaveLength(0);
      },
    );

    it('FR-006: a refused submit retains the draft and the draft can still be submitted', async () => {
      const { submit, lifecycle, tables } = setup();
      const draft = await lifecycle.createDraft(
        'u-student',
        'asg-1',
        { intent_id: intent(1), text: 'work in progress' } as never,
        idem(1),
      );
      await expect(
        submit.submit(
          'u-student',
          'asg-1',
          { intent_id: intent(2), text: 'a', file_id: intent(9) } as never,
          idem(2),
        ),
      ).rejects.toMatchObject({ code: 'SUBMISSION_PAYLOAD_INVALID' });
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
      expect(tables.lms_assignment_attempts.rows[0].state).toBe('draft');
      expect(tables.lms_attempt_versions.rows).toHaveLength(1);
      const out = await submit.submit(
        'u-student',
        'asg-1',
        body(3, { attempt_id: draft.attempt.id }) as never,
        idem(3),
      );
      expect(out.attempt.id).toBe(draft.attempt.id);
      expect(out.version.version_no).toBe(2);
      expect(out.attempt.state).toBe('submitted');
    });

    it('FR-006: a policy that accepts links accepts one https link and refuses text and other schemes', async () => {
      const { submit } = setup({ submission_format: 'external_link' });
      for (const [payload, reason] of [
        [{ text: 'hello' }, 'wrong_type'],
        [{ link: 'http://example.org' }, 'link_invalid'],
        [{ link: 'https://user:pw@example.org' }, 'link_invalid'],
        [{ link: `https://example.org/${'a'.repeat(2050)}` }, 'link_invalid'],
        [{ link: 'not a url' }, 'link_invalid'],
      ] as const) {
        await expect(
          submit.submit(
            'u-student',
            'asg-1',
            { intent_id: intent(1), ...payload } as never,
            idem(1),
          ),
        ).rejects.toMatchObject({ details: { reason } });
      }
      const ok = await submit.submit(
        'u-student',
        'asg-1',
        { intent_id: intent(2), link: 'https://example.org/work' } as never,
        idem(2),
      );
      expect(ok.version.payload_type).toBe('link');
      expect(ok.version.link_url).toBe('https://example.org/work');
    });

    it('FR-006: a format with no submittable payload type (quiz) is refused', async () => {
      const { submit } = setup({ submission_format: 'online_quiz' });
      await expect(
        submit.submit('u-student', 'asg-1', body(1) as never, idem(1)),
      ).rejects.toMatchObject({
        details: { reason: 'format_not_submittable' },
      });
    });
  });

  describe('FR-005 lateness facts', () => {
    it.each([
      ['exactly at the due instant', DUE, false, 0],
      ['one second before the due instant', new Date(+DUE - 1000), false, 0],
      ['one second after the due instant', new Date(+DUE + 1000), true, 1],
      [
        '40 minutes after the due instant',
        new Date(+DUE + 40 * 60 * 1000),
        true,
        2400,
      ],
    ])('FR-005: %s', async (_name, at, isLate, seconds) => {
      jest.setSystemTime(at);
      const { submit, tables } = setup();
      const out = await submit.submit(
        'u-student',
        'asg-1',
        body(1) as never,
        idem(1),
      );
      expect(out.lateness).toMatchObject({
        is_late: isLate,
        late_by_seconds: seconds,
        policy_version: 1,
        extension_version: 1,
        deadline_instant: DUE.toISOString(),
        receipt_id: out.receipt?.id,
      });
      // The fact is a fact only: no penalty, score or consequence record exists.
      expect(Object.keys(tables.lms_lateness_facts.rows[0]).join()).not.toMatch(
        /penalt|score|percent|deduct/,
      );
      expect(tables.lms_lateness_consequences.rows).toHaveLength(0);
    });

    it('FR-005: a late arrival is accepted and the fact is bound to the policy version in force at receipt', async () => {
      jest.setSystemTime(new Date(+DUE + 3600_000));
      const { submit, tables } = setup();
      tables.lms_assignment_policy_versions.rows.push({
        ...tables.lms_assignment_policy_versions.rows[0],
        id: 'pol-2',
        version: 2,
        kind: 'extension',
        due_instant: new Date(+DUE + 2 * 3600_000),
      });
      tables.lms_assignments.rows[0].policy_version = 2;
      const out = await submit.submit(
        'u-student',
        'asg-1',
        body(1) as never,
        idem(1),
      );
      // One hour late against the original deadline, but the extension (version 2) is in force.
      expect(out.lateness).toMatchObject({
        is_late: false,
        policy_version: 2,
        extension_version: 2,
      });
    });
  });

  describe('FR-007 / US-65.4 retained versions', () => {
    it('FR-007: resubmission supersedes the first attempt without overwriting it, then withdraw keeps every byte retrievable by audit', async () => {
      const { submit, withdraw, audit, tables } = setup({
        attempts_allowed: 2,
      });
      const a1 = await submit.submit(
        'u-student',
        'asg-1',
        body(1) as never,
        idem(1),
      );
      const a2 = await submit.submit(
        'u-student',
        'asg-1',
        body(2) as never,
        idem(2),
      );
      expect(a2.attempt.attempt_no).toBe(2);
      const w = await withdraw.withdraw(
        'u-student',
        'asg-1',
        a2.attempt.id,
        { intent_id: intent(3), reason: 'wrong file' } as never,
        idem(3),
      );
      expect(w.attempt.state).toBe('withdrawn');

      const states = Object.fromEntries(
        tables.lms_assignment_attempts.rows.map((r) => [r.attempt_no, r.state]),
      );
      expect(states).toEqual({ 1: 'superseded', 2: 'withdrawn' });

      const v1 = await audit.versions(
        'u-teacher',
        'asg-1',
        a1.attempt.id,
        {},
        ADMIN_ROWS,
      );
      const v2 = await audit.versions(
        'u-teacher',
        'asg-1',
        a2.attempt.id,
        {},
        ADMIN_ROWS,
      );
      expect(
        v1.data.map((v) => [v.version_no, v.state, v.text_content]),
      ).toEqual([
        [1, 'submitted', 'answer 1'],
        [2, 'superseded', null],
      ]);
      expect(
        v2.data.map((v) => [v.version_no, v.state, v.text_content, v.reason]),
      ).toEqual([
        [1, 'submitted', 'answer 2', null],
        [2, 'withdrawn', null, 'wrong file'],
      ]);
      // Both receipts survive; the superseded and withdrawn versions are new rows.
      expect(tables.lms_submission_receipts.rows).toHaveLength(2);
    });

    it('FR-007: a retained version cannot be overwritten or deleted (the append-only rule the migration enforces)', async () => {
      const { submit, tables } = setup();
      await submit.submit('u-student', 'asg-1', body(1) as never, idem(1));
      await expect(
        tables.lms_attempt_versions.updateMany({
          where: {},
          data: { text_content: 'x' },
        }),
      ).rejects.toThrow('lms.append_only');
      await expect(
        tables.lms_submission_receipts.updateMany({
          where: {},
          data: { received_at: new Date() },
        }),
      ).rejects.toThrow('lms.append_only');
    });

    it('FR-007: a failed commit leaves no partial attempt, receipt or audit fact', async () => {
      const { submit, tables } = setup();
      tables.audit_logs.create.mockRejectedValueOnce(
        new Error('audit unavailable'),
      );
      await expect(
        submit.submit('u-student', 'asg-1', body(1) as never, idem(1)),
      ).rejects.toThrow('audit unavailable');
      for (const t of [
        tables.lms_assignment_attempts,
        tables.lms_attempt_versions,
        tables.lms_submission_receipts,
        tables.lms_lateness_facts,
      ]) {
        expect(t.rows).toHaveLength(0);
      }
    });

    it('FR-007: withdraw is for a submitted attempt only, replays idempotently and is bound to the caller', async () => {
      const { submit, withdraw, lifecycle, tables } = setup();
      const draft = await lifecycle.createDraft(
        'u-student',
        'asg-1',
        body(1) as never,
        idem(1),
      );
      await expect(
        withdraw.withdraw(
          'u-student',
          'asg-1',
          draft.attempt.id,
          { intent_id: intent(2), reason: 'r' } as never,
          idem(2),
        ),
      ).rejects.toMatchObject({ code: 'SUBMISSION_ATTEMPT_STATE_INVALID' });
      const sub = await submit.submit(
        'u-student',
        'asg-1',
        body(3, { attempt_id: draft.attempt.id }) as never,
        idem(3),
      );
      const dto = { intent_id: intent(4), reason: 'mistake' } as never;
      const first = await withdraw.withdraw(
        'u-student',
        'asg-1',
        sub.attempt.id,
        dto,
        idem(4),
      );
      const again = await withdraw.withdraw(
        'u-student',
        'asg-1',
        sub.attempt.id,
        dto,
        idem(4),
      );
      expect(again.version.id).toBe(first.version.id);
      expect(
        tables.lms_attempt_versions.rows.filter((v) => v.state === 'withdrawn'),
      ).toHaveLength(1);
      // A different learner cannot withdraw it: the attempt is not found for them.
      tables.profiles.rows.push({ id: 'u-other', tenant_id: 'tenant-1' });
      tables.students.rows.push({
        id: 'stu-2',
        profile_id: 'u-other',
        tenant_id: 'tenant-1',
        organization_id: 'school-x',
        deleted_at: null,
      });
      await expect(
        withdraw.withdraw(
          'u-other',
          'asg-1',
          sub.attempt.id,
          { intent_id: intent(5), reason: 'x' } as never,
          idem(5),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('SC-005: property over generated transition sequences: every submitted version stays retrievable and unchanged', async () => {
      let seed = 20261110;
      const rand = (n: number) => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed % n;
      };
      for (let run = 0; run < 25; run += 1) {
        const { submit, withdraw, lifecycle, audit, tables } = setup({
          attempts_allowed: 3,
        });
        const submitted = new Map<string, string>();
        let n = 0;
        for (let step = 0; step < 8; step += 1) {
          n += 1;
          const action = rand(3);
          try {
            if (action === 0) {
              const out = await submit.submit(
                'u-student',
                'asg-1',
                body(n) as never,
                idem(n),
              );
              submitted.set(out.version.id, `answer ${n}`);
            } else if (action === 1) {
              await lifecycle.createDraft(
                'u-student',
                'asg-1',
                body(n) as never,
                idem(n),
              );
            } else {
              const live = tables.lms_assignment_attempts.rows.find(
                (r) => r.state === 'submitted',
              );
              if (live) {
                await withdraw.withdraw(
                  'u-student',
                  'asg-1',
                  live.id,
                  { intent_id: intent(n), reason: 'r' } as never,
                  idem(n),
                );
              }
            }
          } catch {
            // Refusals (exhausted attempts, wrong state) are allowed; data must stay intact.
          }
        }
        for (const attempt of tables.lms_assignment_attempts.rows) {
          const page = await audit.versions(
            'u-teacher',
            'asg-1',
            attempt.id,
            { limit: 100 },
            ADMIN_ROWS,
          );
          expect(page.data.map((v) => v.version_no)).toEqual(
            page.data.map((_v, i) => i + 1),
          );
          for (const v of page.data) {
            if (submitted.has(v.id))
              expect(v.text_content).toBe(submitted.get(v.id));
          }
        }
        for (const [versionId, text] of submitted) {
          const row = tables.lms_attempt_versions.rows.find(
            (v) => v.id === versionId,
          );
          expect(row?.text_content).toBe(text);
        }
        expect(tables.lms_assignment_attempts.rows.length).toBeLessThanOrEqual(
          3,
        );
        expect(tables.lms_submission_receipts.rows).toHaveLength(
          submitted.size,
        );
      }
    });
  });

  describe('US-65.4 draft attempts and audience', () => {
    it('US-65.4: the server allocates the attempt identity; a second draft write appends a version to the same attempt', async () => {
      const { lifecycle, tables } = setup();
      const first = await lifecycle.createDraft(
        'u-student',
        'asg-1',
        body(1) as never,
        idem(1),
      );
      const second = await lifecycle.createDraft(
        'u-student',
        'asg-1',
        body(2, { text: 'more work' }) as never,
        idem(2),
      );
      expect(second.attempt.id).toBe(first.attempt.id);
      expect(second.version.version_no).toBe(2);
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
      expect(tables.lms_assignment_attempts.rows[0].state).toBe('draft');
      expect(tables.lms_submission_receipts.rows).toHaveLength(0);
    });

    it('US-65.4: a draft with an invalid payload is refused and a draft with none is allowed', async () => {
      const { lifecycle, tables } = setup();
      await expect(
        lifecycle.createDraft(
          'u-student',
          'asg-1',
          { intent_id: intent(1), text: 'a', link: 'https://x.org' } as never,
          idem(1),
        ),
      ).rejects.toMatchObject({ code: 'SUBMISSION_PAYLOAD_INVALID' });
      const empty = await lifecycle.createDraft(
        'u-student',
        'asg-1',
        { intent_id: intent(2) } as never,
        idem(2),
      );
      expect(empty.version.payload_type).toBeNull();
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
    });

    it.each([
      [
        'a draft assignment',
        (t: any) => (t.lms_assignments.rows[0].lifecycle_state = 'draft'),
      ],
      [
        'a legacy assignment',
        (t: any) => (t.lms_assignments.rows[0].anchor_kind = 'legacy'),
      ],
      [
        'another tenant',
        (t: any) => (t.lms_assignments.rows[0].tenant_id = 'tenant-2'),
      ],
      [
        'a learner who is not enrolled',
        (t: any) => (t.student_enrollments.rows[0].status = 'withdrawn'),
      ],
      [
        'a learner of another school',
        (t: any) => (t.students.rows[0].organization_id = 'school-y'),
      ],
    ])('US-65.4: %s answers 404 and creates nothing', async (_n, mutate) => {
      const { submit, tables } = setup();
      mutate(tables);
      await expect(
        submit.submit('u-student', 'asg-1', body(1) as never, idem(1)),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(tables.lms_assignment_attempts.rows).toHaveLength(0);
    });
  });

  describe('audit reads', () => {
    it('FR-007: version pages are keyset-paginated, at most 100, with an opaque tenant-bound cursor', async () => {
      const { submit, lifecycle, audit, tables } = setup({
        attempts_allowed: 2,
      });
      const draft = await lifecycle.createDraft(
        'u-student',
        'asg-1',
        body(1) as never,
        idem(1),
      );
      for (let n = 2; n <= 5; n += 1) {
        await lifecycle.createDraft(
          'u-student',
          'asg-1',
          body(n) as never,
          idem(n),
        );
      }
      await submit.submit(
        'u-student',
        'asg-1',
        body(6, { attempt_id: draft.attempt.id }) as never,
        idem(6),
      );
      const page1 = await audit.versions(
        'u-teacher',
        'asg-1',
        draft.attempt.id,
        { limit: 4 },
        ADMIN_ROWS,
      );
      expect(page1.data).toHaveLength(4);
      expect(page1.meta.hasMore).toBe(true);
      const page2 = await audit.versions(
        'u-teacher',
        'asg-1',
        draft.attempt.id,
        { limit: 4, cursor: page1.meta.nextCursor as string },
        ADMIN_ROWS,
      );
      expect(page2.data.map((v) => v.version_no)).toEqual([5, 6]);
      expect(page2.meta.hasMore).toBe(false);
      // A limit above the ceiling is clamped to 100; a foreign tenant's cursor is refused.
      const huge = await audit.versions(
        'u-teacher',
        'asg-1',
        draft.attempt.id,
        { limit: 5000 },
        ADMIN_ROWS,
      );
      expect(huge.meta.limit).toBe(100);
      const foreign = Buffer.from(
        JSON.stringify({ v: 1, t: 'tenant-2', k: 1 }),
      ).toString('base64url');
      await expect(
        audit.versions(
          'u-teacher',
          'asg-1',
          draft.attempt.id,
          { cursor: foreign },
          ADMIN_ROWS,
        ),
      ).rejects.toMatchObject({ status: 400 });
      expect(
        tables.lms_attempt_versions.findMany.mock.calls.every(
          (c: any) => c[0].where.tenant_id === 'tenant-1',
        ),
      ).toBe(true);
    });

    it('FR-007: an unauthorized caller (no role row in the assignment school) cannot retrieve prior bytes: 404', async () => {
      const { submit, audit } = setup();
      const out = await submit.submit(
        'u-student',
        'asg-1',
        body(1) as never,
        idem(1),
      );
      await expect(
        audit.versions('u-teacher', 'asg-1', out.attempt.id, {}, [
          { role: 'teacher', organization_id: 'school-y' },
        ]),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        audit.versions('u-teacher', 'asg-1', out.attempt.id, {}, []),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('US-65.5: lateness facts are listed as facts only and an unknown assignment answers 404', async () => {
      jest.setSystemTime(new Date(+DUE + 600_000));
      const { submit, audit } = setup();
      await submit.submit('u-student', 'asg-1', body(1) as never, idem(1));
      const facts = await audit.lateness('u-teacher', 'asg-1', {}, ADMIN_ROWS);
      expect(facts.data).toHaveLength(1);
      expect(facts.data[0]).toMatchObject({
        is_late: true,
        late_by_seconds: 600,
      });
      await expect(
        audit.lateness('u-teacher', 'nope', {}, ADMIN_ROWS),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
