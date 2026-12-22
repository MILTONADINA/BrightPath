import 'reflect-metadata';
import {
  BadRequestException,
  HttpException,
  NotFoundException,
  RequestMethod,
} from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TertiaryAttendanceCaptureCorrectionDto,
  TertiaryAttendanceCaptureRecordDto,
} from './dto/capture-record.dto';
import {
  DenyAllTertiaryAttendanceFlagSource,
  TERTIARY_ATTENDANCE_OPERATION_KEY,
  TertiaryAttendanceAdmissionGuard,
  TertiaryAttendanceAdmissionService,
} from './tertiary-attendance-admission.service';
import { TertiaryAttendanceCaptureController } from './tertiary-attendance-capture.controller';
import { TertiaryAttendanceCaptureService } from './tertiary-attendance-capture.service';
import {
  CAPTURE_OPERATIONS,
  captureActor,
  toRemarkView,
  type CaptureActor,
  type CaptureCorrectionWrite,
  type CaptureRecordRow,
  type CaptureRecordWrite,
} from './tertiary-attendance-capture-flow.helper';
import {
  CAPTURE_METHOD_OPERATIONS,
  captureMethodGate,
  type MethodApprovals,
} from './tertiary-attendance-method-gate.helper';
import type { AggregateState } from './tertiary-attendance-signal-decision.helper';
import {
  DisabledTertiaryAttendanceStore,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';

/**
 * Feature 85 capture wiring: FR-006, US-85.5, FR-007, FR-010. Written per the owner
 * order of 2026-11-10 (code first); executed by the integrator, not by the coder.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const OTHER_ORG = '33333333-3333-4333-8333-333333333333';
const SESSION = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const RECORD = '66666666-6666-4666-8666-666666666666';
const ACTOR = '77777777-7777-4777-8777-777777777777';
const SERVER_NOW = '2026-11-12T05:00:00.000Z';

const actor: CaptureActor = {
  tenantId: TENANT,
  actorId: ACTOR,
  idempotencyKey: 'key-0000001',
  scope: { tenantWide: false, organizationIds: [ORG] },
  roleRows: [{ role: 'lecturer', organization_id: ORG }],
};

const aggregate = (over: Partial<AggregateState> = {}): AggregateState => ({
  sessionId: SESSION,
  rosterVersion: 3,
  policyVersion: 2,
  baseVersion: 7,
  decisions: {},
  committedIntentIds: ['intent-used-1'],
  ...over,
});

const recordRow = (over: Partial<CaptureRecordRow> = {}): CaptureRecordRow => ({
  recordId: RECORD,
  sessionId: SESSION,
  learnerId: LEARNER,
  state: 'present',
  version: 1,
  aggregateBaseVersion: 8,
  rosterVersion: 3,
  policyVersion: 2,
  intentId: 'intent-new-01',
  decidedBy: ACTOR,
  supersedesVersion: null,
  correctionReason: null,
  timezone: 'Africa/Nairobi',
  calendarVersion: 'cal-2026-v1',
  captureTime: {
    capturedAtUtc: SERVER_NOW,
    receivedAtUtc: SERVER_NOW,
    localDate: '2026-11-12',
    localTime: '08:00:00',
    timezone: 'Africa/Nairobi',
    calendarVersion: 'cal-2026-v1',
    captureProvenance: { source: 'manual', authoritative: false },
    receiptProvenance: { authoritative: true },
  },
  remark: null,
  actorMayCorrect: true,
  actorMayWriteRemark: true,
  ...over,
});

function makeStore() {
  return {
    recordAggregate: jest.fn().mockResolvedValue(aggregate()),
    appendSignal: jest
      .fn()
      .mockResolvedValue({ signalId: '88888888-8888-4888-8888-888888888888' }),
    remarkApproval: jest.fn().mockResolvedValue(null),
    writeRemark: jest.fn().mockResolvedValue({ version: 1 }),
    captureSessionFacts: jest.fn().mockResolvedValue({
      sessionId: SESSION,
      timezone: 'Africa/Nairobi',
      calendarVersion: 'cal-2026-v1',
      learnerOnRoster: true,
      actorMayCapture: true,
    }),
    commitCaptureRecord: jest
      .fn()
      .mockImplementation((_s: unknown, _id: string, w: CaptureRecordWrite) =>
        Promise.resolve({
          status: 'committed',
          row: recordRow({ state: w.state, captureTime: w.captureTime }),
        }),
      ),
    captureRecord: jest.fn().mockResolvedValue(recordRow()),
    appendCaptureCorrection: jest
      .fn()
      .mockImplementation(
        (_s: unknown, _id: string, w: CaptureCorrectionWrite) =>
          Promise.resolve({
            status: 'committed',
            row: recordRow({
              state: w.state,
              version: 2,
              supersedesVersion: 1,
              correctionReason: w.reason,
              decidedBy: w.correctedBy,
            }),
          }),
      ),
  };
}

/** Admission double that applies only the real method gate (course attendance on). */
function gateAdmission(approvals: MethodApprovals = {}) {
  return {
    assertAdmitted: jest.fn((_op: string, input: { method?: string }) => {
      if (input.method === undefined) return;
      const v = captureMethodGate(input.method, approvals, {
        courseAttendance: true,
      });
      if (!v.allowed)
        throw new DomainException(v.code!, 'denied', { missing: v.missing });
    }),
  };
}

function build(
  store = makeStore(),
  admission:
    | { assertAdmitted: jest.Mock }
    | TertiaryAttendanceAdmissionService = gateAdmission(),
) {
  const service = new TertiaryAttendanceCaptureService(
    admission as unknown as TertiaryAttendanceAdmissionService,
    store as unknown as TertiaryAttendanceStore,
  );
  return { service, store, admission };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof DomainException)
      return `${e.code}:${String(e.details?.reason ?? e.details?.missing ?? '')}`;
    if (e instanceof HttpException)
      return String(
        (e.getResponse() as { code?: string }).code ?? e.getStatus(),
      );
    throw e;
  }
  throw new Error('expected a refusal');
}

const signalDto = (
  method: 'manual' | 'qr' | 'nfc' | 'biometric' = 'manual',
) => ({
  organization_id: ORG,
  method,
  learner_id: LEARNER,
  captured_at: '2026-11-12T04:59:00.000Z',
  intent_id: 'intent-sig-01',
});
const recordDto = (over: Record<string, unknown> = {}) => ({
  organization_id: ORG,
  learner_id: LEARNER,
  state: 'present' as const,
  base_version: 7,
  roster_version: 3,
  policy_version: 2,
  captured_at: '2026-11-12T04:59:00.000Z',
  intent_id: 'intent-new-01',
  ...over,
});

beforeEach(() => {
  // Only the clock is faked: the server receipt instant must be SERVER_NOW.
  jest.useFakeTimers({
    now: new Date(SERVER_NOW),
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'],
  });
});
afterEach(() => jest.useRealTimers());

describe('FR-006 decisions are separate from capture signals', () => {
  it('a check-in signal is stored as evidence and never writes the decision', async () => {
    const { service, store } = build();
    const out = await service.submitSignal(actor, SESSION, signalDto());
    expect(out.decision_written).toBe(false);
    expect(out.learner_decision).toBe('unmarked');
    expect(store.appendSignal).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: ORG },
      SESSION,
      expect.objectContaining({ outcome: 'accepted_as_evidence' }),
    );
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();
  });

  it.each([
    [
      'wrong roster version',
      { roster_version: 2 },
      `${ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE}:roster_mismatch`,
    ],
    [
      'wrong policy version',
      { policy_version: 1 },
      `${ErrorCode.TERTIARY_ATTENDANCE_POLICY_STALE}:policy_mismatch`,
    ],
    [
      'wrong base version',
      { base_version: 6 },
      `${ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT}:base_mismatch`,
    ],
    [
      'reused operation identity',
      { intent_id: 'intent-used-1' },
      `${ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED}:operation_identity`,
    ],
    [
      'client time as receipt time',
      { received_at: '2026-11-12T04:59:00.000Z' },
      `${ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED}:client_receipt_time`,
    ],
  ])(
    'rejects a record with %s without changing the aggregate',
    async (_label, over, code) => {
      const { service, store } = build();
      expect(
        await codeOf(service.commitRecord(actor, SESSION, recordDto(over))),
      ).toBe(code);
      expect(store.commitCaptureRecord).not.toHaveBeenCalled();
    },
  );

  it('a learner outside the roster cannot be marked', async () => {
    const store = makeStore();
    store.captureSessionFacts.mockResolvedValue({
      sessionId: SESSION,
      timezone: 'Africa/Nairobi',
      calendarVersion: 'c1',
      learnerOnRoster: false,
      actorMayCapture: true,
    });
    const { service } = build(store);
    expect(
      await codeOf(service.commitRecord(actor, SESSION, recordDto())),
    ).toBe(`${ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE}:roster_mismatch`);
  });

  it('two lecturers: the loser of the base-version race gets a typed conflict', async () => {
    const store = makeStore();
    store.commitCaptureRecord.mockResolvedValue({ status: 'version_conflict' });
    const { service } = build(store);
    expect(
      await codeOf(service.commitRecord(actor, SESSION, recordDto())),
    ).toBe(`${ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT}:base_mismatch`);
  });

  it('commits with compare-and-set on the observed base and the explicit scope', async () => {
    const { service, store } = build();
    await service.commitRecord(actor, SESSION, recordDto());
    expect(store.commitCaptureRecord).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: ORG },
      SESSION,
      expect.objectContaining({
        expectedBaseVersion: 7,
        nextBaseVersion: 8,
        intentId: 'intent-new-01',
        idempotencyKey: 'key-0000001',
        decidedBy: ACTOR,
      }),
    );
  });

  it('ordinary commit refuses a sealed decision before calling the record writer', async () => {
    const store = makeStore();
    const original = aggregate({ decisions: { [LEARNER]: 'present' } });
    store.recordAggregate.mockResolvedValue(original);
    const { service } = build(store);
    expect(
      await codeOf(
        service.commitRecord(actor, SESSION, recordDto({ state: 'absent' })),
      ),
    ).toBe(
      `${ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT}:sealed_record_requires_correction`,
    );
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();
    expect(original.decisions).toEqual({ [LEARNER]: 'present' });
    expect(original.baseVersion).toBe(7);
    expect(original.committedIntentIds).toEqual(['intent-used-1']);
  });

  it('an unassigned actor or a foreign session answers the identical hidden response', async () => {
    const store = makeStore();
    store.captureSessionFacts
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        sessionId: SESSION,
        timezone: 'UTC',
        calendarVersion: 'c',
        learnerOnRoster: true,
        actorMayCapture: false,
      });
    const { service } = build(store);
    await expect(
      service.commitRecord(actor, SESSION, recordDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.commitRecord(actor, SESSION, recordDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();
  });

  it('a school the caller holds no role row for is refused before any store call', async () => {
    const { service, store } = build();
    await expect(
      service.commitRecord(
        actor,
        SESSION,
        recordDto({ organization_id: OTHER_ORG }),
      ),
    ).rejects.toBeInstanceOf(HttpException);
    expect(store.captureSessionFacts).not.toHaveBeenCalled();
  });
});

describe('US-85.5 capture signals stay separate from attendance decisions', () => {
  it('an unmarked learner stays unmarked after a signal; an off-roster signal is retained as rejected evidence', async () => {
    const store = makeStore();
    const { service } = build(store);
    expect(
      (await service.submitSignal(actor, SESSION, signalDto()))
        .learner_decision,
    ).toBe('unmarked');
    store.captureSessionFacts.mockResolvedValue({
      sessionId: SESSION,
      timezone: 'Africa/Nairobi',
      calendarVersion: 'c1',
      learnerOnRoster: false,
      actorMayCapture: true,
    });
    const off = await service.submitSignal(actor, SESSION, signalDto());
    expect(off).toMatchObject({
      outcome: 'REJECTED',
      rejection_reason: 'roster_mismatch',
      learner_decision: null,
      decision_written: false,
    });
  });

  it('no clinical remark is written or exposed', async () => {
    const { service, store } = build();
    const dto = {
      organization_id: ORG,
      purpose: 'clinical',
      audience: 'lecturer',
      text: 'x',
      prior_version: null,
      intent_id: 'intent-rem-01',
    };
    expect(await codeOf(service.writeRemark(actor, RECORD, dto))).toBe(
      `${ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW}:clinical_requires_sensitive_field`,
    );
    expect(store.captureRecord).not.toHaveBeenCalled();
    expect(
      toRemarkView(
        {
          purpose: 'clinical',
          audience: 'a',
          text: 't',
          version: 1,
          retentionDays: 30,
          authorId: ACTOR,
        },
        false,
      ),
    ).toBeNull();
  });

  it('an unauthorised correction denies; an authorised one keeps prior attribution', async () => {
    const store = makeStore();
    store.captureRecord.mockResolvedValueOnce(
      recordRow({ actorMayCorrect: false }),
    );
    const { service } = build(store);
    const dto = {
      organization_id: ORG,
      state: 'absent' as const,
      base_version: 1,
      reason: 'Learner left at 08:10',
      intent_id: 'intent-cor-01',
    };
    await expect(
      service.correctRecord(actor, RECORD, dto),
    ).rejects.toBeInstanceOf(NotFoundException);
    const out = await service.correctRecord(actor, RECORD, dto);
    expect(out).toMatchObject({
      version: 2,
      supersedes_version: 1,
      correction_reason: 'Learner left at 08:10',
      decided_by: ACTOR,
    });
  });
});

describe('FR-007 capture time, manual baseline and remarks', () => {
  it('keeps canonical instant, school-local value, timezone, calendar version and separate provenance', async () => {
    const { service } = build();
    const out = await service.commitRecord(
      actor,
      SESSION,
      recordDto({ captured_at: '2027-01-01T00:00:00.000Z' }),
    );
    expect(out.capture_time).toMatchObject({
      captured_at_utc: '2027-01-01T00:00:00.000Z',
      received_at_utc: SERVER_NOW,
      timezone: 'Africa/Nairobi',
      calendar_version: 'cal-2026-v1',
      local_date: '2027-01-01',
      local_time: '03:00:00',
      capture_source: 'manual',
      capture_authoritative: false,
      receipt_authoritative: true,
    });
  });

  it('manual capture works while QR, NFC and biometric are unapproved', async () => {
    const { service, admission } = build(makeStore(), gateAdmission({}));
    await expect(
      service.commitRecord(actor, SESSION, recordDto()),
    ).resolves.toMatchObject({ state: 'present' });
    expect(
      (admission as { assertAdmitted: jest.Mock }).assertAdmitted,
    ).toHaveBeenCalledWith(CAPTURE_OPERATIONS.record, {
      method: 'manual',
      roles: ['lecturer'],
    });
  });

  it('a correction requires a non-blank reason and appends a superseding version', async () => {
    const blank = plainToInstance(TertiaryAttendanceCaptureCorrectionDto, {
      organization_id: ORG,
      state: 'absent',
      base_version: 1,
      reason: '   ',
      intent_id: 'intent-cor-02',
    });
    expect((await validate(blank)).map((e) => e.property)).toContain('reason');
    const store = makeStore();
    store.captureRecord.mockResolvedValue(recordRow({ version: 3 }));
    const { service } = build(store);
    const stale = {
      organization_id: ORG,
      state: 'absent' as const,
      base_version: 2,
      reason: 'r',
      intent_id: 'intent-cor-03',
    };
    expect(await codeOf(service.correctRecord(actor, RECORD, stale))).toBe(
      `${ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT}:base_mismatch`,
    );
    expect(store.appendCaptureCorrection).not.toHaveBeenCalled();
  });

  it('a remark is stored only for its approved purpose, audience and retention', async () => {
    const store = makeStore();
    const { service } = build(store);
    const dto = {
      organization_id: ORG,
      purpose: 'participation',
      audience: 'lecturer',
      text: 'Asked good questions',
      prior_version: null,
      intent_id: 'intent-rem-02',
    };
    expect(await codeOf(service.writeRemark(actor, RECORD, dto))).toBe(
      `${ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW}:no_approval`,
    );
    expect(store.writeRemark).not.toHaveBeenCalled();
    store.remarkApproval.mockResolvedValue({
      purposes: ['participation'],
      audiences: ['lecturer'],
      retentionDays: { participation: 90 },
    });
    const out = await service.writeRemark(actor, RECORD, dto);
    expect(out).toMatchObject({
      visible: true,
      remark: { version: 1, retention_days: 90, author_id: ACTOR },
    });
    expect(
      await codeOf(
        service.writeRemark(actor, RECORD, { ...dto, prior_version: 4 }),
      ),
    ).toBe(
      `${ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT}:remark_version_mismatch`,
    );
  });

  it('the commit DTO never accepts unmarked as a deliberate decision', async () => {
    const dto = plainToInstance(
      TertiaryAttendanceCaptureRecordDto,
      recordDto({ state: 'unmarked' }),
    );
    expect((await validate(dto)).map((e) => e.property)).toContain('state');
  });
});

describe('FR-010 biometric, QR and NFC are separate operations', () => {
  it.each(['qr', 'nfc', 'biometric'] as const)(
    '%s signal is denied naming its missing approval, before any store call',
    async (m) => {
      const { service, store } = build();
      expect(
        await codeOf(service.submitSignal(actor, SESSION, signalDto(m))),
      ).toBe(
        `${ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED}:${m}.approval`,
      );
      expect(store.captureSessionFacts).not.toHaveBeenCalled();
      expect(store.appendSignal).not.toHaveBeenCalled();
    },
  );

  it('approving QR only leaves NFC and biometric denied', async () => {
    const { service, admission } = build(
      makeStore(),
      gateAdmission({ qr: true }),
    );
    await expect(
      service.submitSignal(actor, SESSION, signalDto('qr')),
    ).resolves.toMatchObject({ method: 'qr', decision_written: false });
    expect(
      (admission as { assertAdmitted: jest.Mock }).assertAdmitted,
    ).toHaveBeenCalledWith(CAPTURE_METHOD_OPERATIONS.qr, {
      method: 'qr',
      roles: ['lecturer'],
    });
    expect(
      await codeOf(
        build(makeStore(), gateAdmission({ qr: true })).service.submitSignal(
          actor,
          SESSION,
          signalDto('nfc'),
        ),
      ),
    ).toBe(`${ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED}:nfc.approval`);
    expect(
      await codeOf(
        build(makeStore(), gateAdmission({ qr: true })).service.submitSignal(
          actor,
          SESSION,
          signalDto('biometric'),
        ),
      ),
    ).toBe(
      `${ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED}:biometric.approval`,
    );
  });

  it('with every flag off the real admission denies before any domain read', async () => {
    const store = makeStore();
    const { service } = build(
      store,
      new TertiaryAttendanceAdmissionService(
        new DenyAllTertiaryAttendanceFlagSource(),
      ),
    );
    expect(
      await codeOf(service.submitSignal(actor, SESSION, signalDto())),
    ).toBe(`${ErrorCode.TERTIARY_ATTENDANCE_DISABLED}:courseAttendance`);
    expect(
      await codeOf(service.commitRecord(actor, SESSION, recordDto())),
    ).toBe(`${ErrorCode.TERTIARY_ATTENDANCE_DISABLED}:courseAttendance`);
    expect(store.captureSessionFacts).not.toHaveBeenCalled();
  });

  it('the Release 1 store (no table) refuses with the disabled code, never a TypeError', async () => {
    const { service } = build(new DisabledTertiaryAttendanceStore() as never);
    expect(
      await codeOf(service.commitRecord(actor, SESSION, recordDto())),
    ).toBe(`${ErrorCode.TERTIARY_ATTENDANCE_DISABLED}:`);
    expect(
      await codeOf(service.submitSignal(actor, SESSION, signalDto())),
    ).toBe(`${ErrorCode.TERTIARY_ATTENDANCE_DISABLED}:`);
  });
});

describe('capture route wiring', () => {
  const proto = TertiaryAttendanceCaptureController.prototype;
  it('mounts under /tertiary/attendance with admission after auth and roles', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, TertiaryAttendanceCaptureController),
    ).toBe('tertiary/attendance');
    expect(
      Reflect.getMetadata(GUARDS_METADATA, TertiaryAttendanceCaptureController),
    ).toEqual([SupabaseGuard, RolesGuard, TertiaryAttendanceAdmissionGuard]);
  });

  it.each([
    [
      'submitSignal',
      'sessions/:id/signals',
      RequestMethod.POST,
      CAPTURE_OPERATIONS.signal,
    ],
    [
      'commitRecord',
      'sessions/:id/records',
      RequestMethod.POST,
      CAPTURE_OPERATIONS.record,
    ],
    [
      'correctRecord',
      'records/:id/corrections',
      RequestMethod.POST,
      CAPTURE_OPERATIONS.correction,
    ],
    [
      'writeRemark',
      'records/:id/remark',
      RequestMethod.PUT,
      CAPTURE_OPERATIONS.remark,
    ],
  ] as const)(
    '%s -> %s declares its admission operation',
    (handler, path, method, operation) => {
      const fn = proto[handler];
      expect(Reflect.getMetadata(PATH_METADATA, fn)).toBe(path);
      expect(Reflect.getMetadata(METHOD_METADATA, fn)).toBe(method);
      expect(
        Reflect.getMetadata(TERTIARY_ATTENDANCE_OPERATION_KEY, fn),
      ).toMatchObject({ operation });
    },
  );

  it('every mutation requires an Idempotency-Key (legacy header accepted)', () => {
    const req = {
      user: { sub: ACTOR, tenant_id: TENANT },
      organizationScope: actor.scope,
      authorizedRoleRows: actor.roleRows,
    } as never;
    expect(() => captureActor(req, undefined, undefined)).toThrow(
      BadRequestException,
    );
    expect(captureActor(req, undefined, 'legacy-key-01').idempotencyKey).toBe(
      'legacy-key-01',
    );
    expect(captureActor(req, 'key-0000001', undefined)).toMatchObject({
      tenantId: TENANT,
      actorId: ACTOR,
    });
  });
});

describe('capture refusals on hidden resources and racing writes', () => {
  const remarkDto = {
    organization_id: ORG,
    purpose: 'participation',
    audience: 'lecturer',
    text: 't',
    prior_version: null,
    intent_id: 'intent-rem-09',
  };
  const approval = {
    purposes: ['participation'],
    audiences: ['lecturer'],
    retentionDays: { participation: 90 },
  };

  it('a signal for a session the actor may not capture is hidden and nothing is stored', async () => {
    const store = makeStore();
    store.captureSessionFacts.mockResolvedValueOnce(null);
    const { service } = build(store);
    await expect(
      service.submitSignal(actor, SESSION, signalDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.appendSignal).not.toHaveBeenCalled();
  });

  it('a session with no decision aggregate is hidden and no record is committed', async () => {
    const store = makeStore();
    store.recordAggregate.mockResolvedValueOnce(null);
    const { service } = build(store);
    await expect(
      service.commitRecord(actor, SESSION, recordDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();
  });

  it('a whitespace-only correction reason is refused before any record read', async () => {
    const { service, store } = build();
    const dto = {
      organization_id: ORG,
      state: 'absent' as const,
      base_version: 1,
      reason: '   ',
      intent_id: 'intent-cor-09',
    };
    expect(await codeOf(service.correctRecord(actor, RECORD, dto))).toBe(
      `${ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED}:reason_required`,
    );
    expect(store.captureRecord).not.toHaveBeenCalled();
  });

  it('a remark on a record the actor may not annotate is hidden', async () => {
    const store = makeStore();
    store.captureRecord.mockResolvedValueOnce(
      recordRow({ actorMayWriteRemark: false }),
    );
    const { service } = build(store);
    await expect(
      service.writeRemark(actor, RECORD, remarkDto),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.writeRemark).not.toHaveBeenCalled();
  });

  it('a remark write that lands on a different version is a version conflict', async () => {
    const store = makeStore();
    store.remarkApproval.mockResolvedValue(approval);
    store.writeRemark.mockResolvedValueOnce({ version: 5 });
    const { service } = build(store);
    expect(await codeOf(service.writeRemark(actor, RECORD, remarkDto))).toBe(
      `${ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT}:remark_version_mismatch`,
    );
  });
});
