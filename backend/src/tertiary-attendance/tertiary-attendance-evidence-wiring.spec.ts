import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DenyAllTertiaryAttendanceFlagSource,
  TERTIARY_ATTENDANCE_OPERATION_KEY,
  TertiaryAttendanceAdmissionGuard,
  TertiaryAttendanceAdmissionService,
} from './tertiary-attendance-admission.service';
import { BIOMETRIC_PREREQUISITES } from './tertiary-attendance-biometric.helper';
import { TERTIARY_ATTENDANCE_CAPABILITIES } from '../common/capabilities/tertiary-attendance.capabilities';
import { TertiaryAttendanceEvidenceController } from './tertiary-attendance-evidence.controller';
import { TertiaryAttendanceEvidenceService } from './tertiary-attendance-evidence.service';
import {
  DisabledTertiaryAttendanceEvidenceStore,
  EVIDENCE_OPS,
  PER_SESSION_THROTTLE,
  type EvidenceActor,
  type TertiaryAttendanceEvidenceStore,
} from './tertiary-attendance-evidence-flow.helper';
import type { TertiaryAttendanceStore } from './tertiary-attendance-store.port';
import { TertiaryAttendanceBiometricMatchDto } from './dto/evidence-biometric.dto';
import { TertiaryAttendanceQrResponseSubmitDto } from './dto/evidence-qr.dto';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const OTHER_ORG = '33333333-3333-4333-8333-333333333333';
const SESSION = '44444444-4444-4444-8444-444444444444';
const OFFERING = '55555555-5555-4555-8555-555555555555';
const CHALLENGE = '66666666-6666-4666-8666-666666666666';
const LEARNER = '77777777-7777-4777-8777-777777777777';
const OTHER_LEARNER = '88888888-8888-4888-8888-888888888888';
const READER = '99999999-9999-4999-8999-999999999999';
const INTENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const KEY = 'idem-key-0001';

const actor = (actorId = LEARNER, organizationIds = [ORG]): EvidenceActor => ({
  actorId,
  tenantId: T,
  roles: ['student'],
  roleScope: { tenantWide: false, organizationIds },
});

function stores() {
  const store = {
    issueQrChallenge: jest.fn(),
    qrChallenge: jest.fn(),
    qrLearnerContext: jest.fn(),
    nfcReader: jest.fn(),
    nfcContext: jest.fn(),
    appendNfcBatch: jest.fn(),
    appendSignal: jest.fn(),
    // The caller is the assigned lecturer unless a case says otherwise.
    isAssignedLecturer: jest.fn().mockResolvedValue(true),
  };
  const evidence = {
    qrIssueContext: jest.fn(),
    appendQrResponse: jest.fn(),
    appendNfcReconciliation: jest.fn(),
    nfcCard: jest.fn(),
    revokeNfcCard: jest.fn(),
  };
  return { store, evidence };
}

function service(admit: boolean) {
  const s = stores();
  const admission = admit
    ? ({
        assertAdmitted: jest.fn(),
      } as unknown as TertiaryAttendanceAdmissionService)
    : new TertiaryAttendanceAdmissionService(
        new DenyAllTertiaryAttendanceFlagSource(),
      );
  const svc = new TertiaryAttendanceEvidenceService(
    admission,
    s.store as unknown as TertiaryAttendanceStore,
    s.evidence as unknown as TertiaryAttendanceEvidenceStore,
  );
  return { svc, ...s };
}

const qrDto = (over: Partial<TertiaryAttendanceQrResponseSubmitDto> = {}) => ({
  intent_id: INTENT,
  organization_id: ORG,
  challenge_id: CHALLENGE,
  offering_id: OFFERING,
  response_nonce: 'nonce-0123456789abcdef',
  claimed_captured_at: '2026-11-12T08:00:00Z',
  ...over,
});
const challenge = (expiresAtIso: string) => ({
  challengeId: CHALLENGE,
  tenantId: T,
  schoolId: ORG,
  sessionId: SESSION,
  offeringId: OFFERING,
  issuerId: 'lecturer',
  issuerAuthorised: true,
  expiresAtIso,
});
const ctx = (over = {}) => ({
  enrolledLearnerIds: [LEARNER],
  usedNonces: [],
  answeredLearnerIds: [],
  correctedLearnerIds: [],
  riskFlag: false,
  ...over,
});
const allStoreMocks = (s: ReturnType<typeof stores>) => [
  ...Object.values(s.store),
  ...Object.values(s.evidence),
];

describe('tertiary attendance evidence wiring (FR-009, FR-011, FR-012)', () => {
  it('guards run auth -> roles -> admission on the /tertiary/attendance prefix', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, TertiaryAttendanceEvidenceController),
    ).toBe('tertiary/attendance');
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        TertiaryAttendanceEvidenceController,
      ),
    ).toEqual([SupabaseGuard, RolesGuard, TertiaryAttendanceAdmissionGuard]);
  });

  it('every route declares an operation; card revocation is not a granted capability yet', () => {
    const p =
      TertiaryAttendanceEvidenceController.prototype as unknown as Record<
        string,
        object
      >;
    const op = (m: string) =>
      Reflect.getMetadata(TERTIARY_ATTENDANCE_OPERATION_KEY, p[m]);
    expect(op('issueQrChallenge')).toEqual({
      operation: EVIDENCE_OPS.qrIssue,
      method: 'qr',
    });
    expect(op('submitQrResponse')).toEqual({
      operation: EVIDENCE_OPS.qrRespond,
      method: 'qr',
    });
    expect(op('submitNfcBatch')).toEqual({
      operation: EVIDENCE_OPS.nfcBatch,
      method: 'nfc',
    });
    expect(op('enrolBiometric').operation).toBe(EVIDENCE_OPS.biometric);
    expect(op('matchBiometric').operation).toBe(EVIDENCE_OPS.biometric);
    expect(op('revokeNfcCard').operation).toBe(EVIDENCE_OPS.cardRevoke);
    expect(TERTIARY_ATTENDANCE_CAPABILITIES as readonly string[]).not.toContain(
      EVIDENCE_OPS.cardRevoke,
    );
  });

  it('with every flag off each operation denies before any store read', async () => {
    const s = service(false);
    const a = actor();
    await expect(
      s.svc.issueQrChallenge(
        a,
        SESSION,
        { intent_id: INTENT, organization_id: ORG },
        KEY,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED });
    await expect(
      s.svc.submitQrResponse(a, SESSION, qrDto(), KEY),
    ).rejects.toMatchObject({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED });
    await expect(
      s.svc.revokeNfcCard(
        a,
        READER,
        { intent_id: INTENT, organization_id: ORG, reason: 'lost' },
        KEY,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED });
    await expect(
      s.svc.enrolBiometric(
        a,
        { intent_id: INTENT, organization_id: ORG, learner_id: LEARNER },
        KEY,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED });
    for (const m of allStoreMocks(s)) expect(m).not.toHaveBeenCalled();
  });

  it('requires Idempotency-Key and a school in scope before any store read', async () => {
    const s = service(true);
    await expect(
      s.svc.submitQrResponse(actor(), SESSION, qrDto(), undefined),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_REQUIRED });
    await expect(
      s.svc.submitQrResponse(
        actor(LEARNER, [OTHER_ORG]),
        SESSION,
        qrDto(),
        KEY,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    for (const m of allStoreMocks(s)) expect(m).not.toHaveBeenCalled();
  });

  it('the disabled evidence store refuses every call with the lane code', async () => {
    await expect(
      new DisabledTertiaryAttendanceEvidenceStore().nfcCard(),
    ).rejects.toMatchObject({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED });
  });

  it('QR issuance throttles per lecturer and session', () => {
    const ctxFor = (id: string) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ params: { id } }) }),
        getClass: () => TertiaryAttendanceEvidenceController,
        getHandler: () => ({ name: 'issueQrChallenge' }),
      }) as never;
    const gen = PER_SESSION_THROTTLE.short.generateKey;
    expect(gen(ctxFor(SESSION), 'lecturer', 'short')).not.toBe(
      gen(ctxFor(OFFERING), 'lecturer', 'short'),
    );
    expect(gen(ctxFor(SESSION), 'lecturer', 'short')).toBe(
      gen(ctxFor(SESSION), 'lecturer', 'short'),
    );
  });
});

describe('FR-011 / US-85.6 QR evidence wiring', () => {
  it('issuance needs an approved lifetime and an authorised issuer (no grants exist yet)', async () => {
    const s = service(true);
    s.evidence.qrIssueContext.mockResolvedValue({
      offeringId: OFFERING,
      issuerAssigned: true,
      sessionActive: true,
      challengeTtlSeconds: null,
    });
    await expect(
      s.svc.issueQrChallenge(
        actor('lecturer'),
        SESSION,
        { intent_id: INTENT, organization_id: ORG },
        KEY,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
    });
    s.evidence.qrIssueContext.mockResolvedValue({
      offeringId: OFFERING,
      issuerAssigned: true,
      sessionActive: true,
      challengeTtlSeconds: 30,
    });
    await expect(
      s.svc.issueQrChallenge(
        actor('lecturer'),
        SESSION,
        { intent_id: INTENT, organization_id: ORG },
        KEY,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED,
    });
    expect(s.store.issueQrChallenge).not.toHaveBeenCalled();
  });

  it('a photographed, expired challenge replayed as another learner is rejected evidence, never presence', async () => {
    const s = service(true);
    s.store.qrChallenge.mockResolvedValue(challenge('2000-01-01T00:00:00Z'));
    s.store.qrLearnerContext.mockResolvedValue(ctx());
    s.evidence.appendQrResponse.mockResolvedValue({
      signalId: 'sig-1',
      receivedAtIso: '2026-11-12T08:00:01Z',
    });
    const out = await s.svc.submitQrResponse(
      actor(OTHER_LEARNER),
      SESSION,
      qrDto(),
      KEY,
    );
    expect(out).toMatchObject({
      outcome: 'rejected',
      code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED,
      records_presence: false,
    });
    expect(s.evidence.appendQrResponse.mock.calls[0][2]).toMatchObject({
      outcome: 'rejected',
      learnerId: OTHER_LEARNER,
    });
  });

  it('a cross-offering response records no presence', async () => {
    const s = service(true);
    s.store.qrChallenge.mockResolvedValue(challenge('2999-01-01T00:00:00Z'));
    s.store.qrLearnerContext.mockResolvedValue(ctx());
    s.evidence.appendQrResponse.mockResolvedValue({
      signalId: 'sig-2',
      receivedAtIso: '2026-11-12T08:00:01Z',
    });
    const out = await s.svc.submitQrResponse(
      actor(),
      SESSION,
      qrDto({ offering_id: READER }),
      KEY,
    );
    expect(out).toMatchObject({
      outcome: 'rejected',
      reason: 'scope_mismatch',
      records_presence: false,
    });
  });

  it('an enrolled authenticated one-use response enters review and preserves the lecturer correction', async () => {
    const s = service(true);
    s.store.qrChallenge.mockResolvedValue(challenge('2999-01-01T00:00:00Z'));
    s.store.qrLearnerContext.mockResolvedValue(
      ctx({ correctedLearnerIds: [LEARNER] }),
    );
    s.evidence.appendQrResponse.mockResolvedValue({
      signalId: 'sig-3',
      receivedAtIso: '2026-11-12T08:00:01Z',
    });
    const out = await s.svc.submitQrResponse(actor(), SESSION, qrDto(), KEY);
    expect(out).toMatchObject({
      outcome: 'review',
      code: null,
      records_presence: false,
      correction_preserved: true,
    });
    expect(s.evidence.appendQrResponse.mock.calls[0][2]).toMatchObject({
      outcome: 'accepted_as_evidence',
      correctionPreserved: true,
    });
  });

  it('the response DTO carries no learner id (the learner is the authenticated principal)', async () => {
    const errors = await validate(
      plainToInstance(TertiaryAttendanceQrResponseSubmitDto, {
        ...qrDto(),
        learner_id: LEARNER,
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.some((e) => e.property === 'learner_id')).toBe(true);
  });
});

describe('FR-012 / US-85.7 NFC evidence wiring', () => {
  const reader = {
    readerId: READER,
    tenantId: T,
    schoolId: ORG,
    registered: true,
    attested: true,
    revoked: true,
    lastSequence: 0,
  };
  const nfcCtx = {
    cards: {
      CARD1: {
        cardUid: 'CARD1',
        principalId: LEARNER,
        revoked: false,
        shared: false,
      },
    },
    enrolledPrincipalIds: [LEARNER],
    usedChallengeIds: [],
  };
  const dto = {
    intent_id: INTENT,
    organization_id: ORG,
    reader_id: READER,
    session_id: SESSION,
    tamper_evident: false,
    signals: [2, 1].map((sequence) => ({
      sequence,
      card_uid: 'CARD1',
      claimed_principal_id: LEARNER,
      session_id: SESSION,
      challenge_id: `${CHALLENGE.slice(0, -1)}${sequence}`,
    })),
  };

  it('an out-of-order batch from a revoked reader is quarantined in device order and commits no mark', async () => {
    const s = service(true);
    s.store.nfcContext.mockResolvedValue(nfcCtx);
    s.store.nfcReader.mockResolvedValue(reader);
    s.evidence.appendNfcReconciliation.mockResolvedValue({
      batchId: 'batch-1',
    });
    const out = await s.svc.submitNfcBatch(actor('lecturer'), dto, KEY);
    expect(out.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_NFC_REJECTED);
    expect(
      out.signals.every(
        (v) =>
          v.outcome === 'quarantined' &&
          v.commits_mark === false &&
          v.evidence_retained,
      ),
    ).toBe(true);
    expect(s.store.nfcContext).toHaveBeenCalledWith(
      expect.anything(),
      SESSION,
      ['CARD1', 'CARD1'],
    );
    expect(s.evidence.appendNfcReconciliation).toHaveBeenCalledTimes(1);
    expect(s.store.appendSignal).not.toHaveBeenCalled();
  });

  it('a session outside the school scope is opaque and nothing is appended', async () => {
    const s = service(true);
    s.store.nfcContext.mockResolvedValue(null);
    await expect(
      s.svc.submitNfcBatch(actor('lecturer'), dto, KEY),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(s.evidence.appendNfcReconciliation).not.toHaveBeenCalled();
  });

  it('a lost or shared card is revoked immediately and evidence is retained', async () => {
    const s = service(true);
    s.evidence.nfcCard.mockResolvedValue({
      cardUid: 'CARD1',
      principalId: LEARNER,
      revoked: false,
      shared: false,
    });
    s.evidence.revokeNfcCard.mockImplementation((_scope, _id, w) =>
      Promise.resolve(w.card),
    );
    const out = await s.svc.revokeNfcCard(
      actor('admin'),
      READER,
      { intent_id: INTENT, organization_id: ORG, reason: 'shared' },
      KEY,
    );
    expect(out).toEqual({
      card_id: READER,
      revoked: true,
      shared: true,
      reason: 'shared',
      evidence_retained: true,
    });
    expect(s.evidence.revokeNfcCard.mock.calls[0][2].card).toMatchObject({
      revoked: true,
      shared: true,
    });
  });
});

describe('FR-009 / US-85.8 biometric routes stay disabled', () => {
  it('enrolment and match name every unapproved prerequisite and touch no store', async () => {
    const s = service(true);
    const match = {
      intent_id: INTENT,
      organization_id: ORG,
      session_id: SESSION,
      learner_id: LEARNER,
      matched: true,
    };
    // Enrolment names no session, so the lecturer rule refuses every caller.
    await expect(
      s.svc.enrolBiometric(
        actor('admin'),
        { intent_id: INTENT, organization_id: ORG, learner_id: LEARNER },
        KEY,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED,
    });
    await expect(
      s.svc.matchBiometric(actor('lecturer'), match, KEY),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING,
      response: { details: { missing: [...BIOMETRIC_PREREQUISITES] } },
    });
    // The one read is the assignment check of the match.
    for (const m of allStoreMocks(s))
      if (m !== s.store.isAssignedLecturer) expect(m).not.toHaveBeenCalled();
  });

  it('no biometric DTO accepts a raw template field', async () => {
    const plain = {
      intent_id: INTENT,
      organization_id: ORG,
      session_id: SESSION,
      learner_id: LEARNER,
      matched: true,
      rawTemplate: 'AAAA',
    };
    const errors = await validate(
      plainToInstance(TertiaryAttendanceBiometricMatchDto, plain),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.some((e) => e.property === 'rawTemplate')).toBe(true);
  });
});
