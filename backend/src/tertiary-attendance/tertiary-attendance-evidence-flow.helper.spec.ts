import type { ExecutionContext } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  BIOMETRIC_APPROVALS_NONE,
  DisabledTertiaryAttendanceEvidenceStore,
  PER_READER_THROTTLE,
  PER_SESSION_THROTTLE,
  TERTIARY_ATTENDANCE_EVIDENCE_STORE_PROVIDER,
  TertiaryAttendanceEvidenceStore,
  assertBiometricActivation,
  buildQrChallenge,
  evidenceActor,
  evidenceNotFound,
  evidenceScope,
  EVIDENCE_OPS,
  EvidenceMutationDocs,
  TertiaryAttendanceCardRevokeOperation,
  nfcBatchView,
  qrChallengeId,
  qrChallengeView,
  qrResponseView,
  qrResponseWrite,
  requireEvidenceIdempotencyKey,
  toNfcBatch,
  type EvidenceActor,
  type QrIssueContext,
} from './tertiary-attendance-evidence-flow.helper';

jest.mock('../common/capabilities/tertiary-attendance.capabilities', () => ({
  holdsTertiaryAttendanceCapability: (roles: readonly string[]) =>
    roles.includes('lecturer'),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const USER = '66666666-6666-4666-8666-666666666666';
const scope = { tenantId: TENANT, organizationId: SCHOOL };

const actor = (over: Partial<EvidenceActor> = {}): EvidenceActor => ({
  actorId: USER,
  tenantId: TENANT,
  roles: ['lecturer'],
  roleScope: { tenantWide: false, organizationIds: [SCHOOL] },
  ...over,
});
const ctx = (over: Partial<QrIssueContext> = {}): QrIssueContext => ({
  offeringId: 'off',
  issuerAssigned: true,
  sessionActive: true,
  challengeTtlSeconds: 60,
  ...over,
});

const thrown = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e as {
      response: { code: string; details?: unknown };
      message: string;
    };
  }
  throw new Error('did not throw');
};

describe('evidence flow helper', () => {
  it('evidenceActor derives identity from the request, never the body', () => {
    const a = evidenceActor({
      user: { sub: USER, tenant_id: TENANT },
      // The held rows carry the ids; RolesGuard's labels are not read.
      authorizedRoles: ['teacher'],
      authorizedRoleRows: [{ role: 'lecturer', organization_id: null }],
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never);
    expect(a).toEqual({
      actorId: USER,
      tenantId: TENANT,
      roles: ['lecturer'],
      roleScope: { tenantWide: true, organizationIds: [] },
    });
    const bare = evidenceActor({
      user: { sub: USER, tenant_id: TENANT },
    } as never);
    expect(bare.roles).toEqual([]);
    expect(bare.roleScope).toEqual({ tenantWide: false, organizationIds: [] });
  });

  describe('idempotency key', () => {
    it('accepts 8-128 url-safe chars', () => {
      expect(requireEvidenceIdempotencyKey('abcd_efg-1')).toBe('abcd_efg-1');
      expect(requireEvidenceIdempotencyKey('a'.repeat(128))).toHaveLength(128);
    });
    it.each([undefined, '', 'short', 'a'.repeat(129), 'bad key!!!!'])(
      'refuses %p',
      (key) => {
        expect(
          thrown(() => requireEvidenceIdempotencyKey(key as never)).response
            .code,
        ).toBe(ErrorCode.VALIDATION_FIELD_REQUIRED);
      },
    );
  });

  it('a school outside scope is the opaque not-found, inside scope returns the leaf', () => {
    expect(evidenceNotFound().message).toBe('Not found');
    expect(evidenceScope(actor(), SCHOOL)).toEqual(scope);
    expect(thrown(() => evidenceScope(actor(), OTHER)).response.code).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  });

  it('card revocation declares its own operation id and nfc method metadata', () => {
    class Probe {
      @TertiaryAttendanceCardRevokeOperation()
      revoke(): void {}
    }
    const keys = Reflect.getMetadataKeys(Probe.prototype.revoke);
    expect(keys).toHaveLength(1);
    expect(Reflect.getMetadata(keys[0], Probe.prototype.revoke)).toEqual({
      operation: EVIDENCE_OPS.cardRevoke,
      method: 'nfc',
    });
  });

  it('mutation docs decorate a handler with swagger metadata', () => {
    class Probe {
      @EvidenceMutationDocs('Issue a challenge')
      issue(): void {}
    }
    const keys = Reflect.getMetadataKeys(Probe.prototype.issue);
    expect(keys.length).toBeGreaterThan(0);
    expect(
      Reflect.getMetadata('swagger/apiOperation', Probe.prototype.issue),
    ).toMatchObject({ summary: 'Issue a challenge' });
  });

  describe('throttle keys', () => {
    const ctxFor = (req: unknown): ExecutionContext =>
      ({
        switchToHttp: () => ({ getRequest: () => req }),
        getClass: () => ({ name: 'Cls' }),
        getHandler: () => ({ name: 'handler' }),
      }) as never;
    const key = (t: typeof PER_SESSION_THROTTLE, req: unknown, tracker = 't') =>
      t.short.generateKey(ctxFor(req), tracker, 'short');

    it('narrows by session id and falls back to empty for non-strings', () => {
      const a = key(PER_SESSION_THROTTLE, { params: { id: 's1' } });
      expect(a).toMatch(/^[0-9a-f]{64}$/);
      expect(a).not.toBe(key(PER_SESSION_THROTTLE, { params: { id: 's2' } }));
      expect(a).not.toBe(
        key(PER_SESSION_THROTTLE, { params: { id: 's1' } }, 'other'),
      );
      expect(key(PER_SESSION_THROTTLE, { params: { id: 5 } })).toBe(
        key(PER_SESSION_THROTTLE, {}),
      );
      expect(PER_SESSION_THROTTLE.medium.generateKey).toBeDefined();
      expect(PER_SESSION_THROTTLE.long.generateKey).toBeDefined();
    });

    it('narrows by reader id from the body', () => {
      expect(key(PER_READER_THROTTLE, { body: { reader_id: 'r1' } })).not.toBe(
        key(PER_READER_THROTTLE, { body: { reader_id: 'r2' } }),
      );
      expect(key(PER_READER_THROTTLE, {})).toBe(
        key(PER_READER_THROTTLE, { body: {} }),
      );
    });
  });

  describe('disabled evidence store', () => {
    it('is the default provider and refuses every method', async () => {
      expect(TERTIARY_ATTENDANCE_EVIDENCE_STORE_PROVIDER).toEqual({
        provide: TertiaryAttendanceEvidenceStore,
        useClass: DisabledTertiaryAttendanceEvidenceStore,
      });
      const store = new DisabledTertiaryAttendanceEvidenceStore();
      for (const call of [
        store.qrIssueContext(),
        store.appendQrResponse(),
        store.appendNfcReconciliation(),
        store.nfcCard(),
        store.revokeNfcCard(),
      ]) {
        await expect(call).rejects.toMatchObject({
          response: expect.objectContaining({
            code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
          }),
        });
      }
    });
  });

  describe('qr', () => {
    it('challenge id is deterministic per intent and shaped as a v5-style uuid', () => {
      const id = qrChallengeId(scope, 's1', USER, 'intent-1');
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      expect(qrChallengeId(scope, 's1', USER, 'intent-1')).toBe(id);
      expect(qrChallengeId(scope, 's1', USER, 'intent-2')).not.toBe(id);
      expect(
        qrChallengeId(
          { ...scope, organizationId: OTHER },
          's1',
          USER,
          'intent-1',
        ),
      ).not.toBe(id);
    });

    it('builds a bounded challenge for an assigned, authorised issuer', () => {
      const c = buildQrChallenge(scope, 's1', actor(), ctx(), 'i1', 1_000_000);
      expect(c).toMatchObject({
        tenantId: TENANT,
        schoolId: SCHOOL,
        sessionId: 's1',
        offeringId: 'off',
        issuerId: USER,
        issuerAuthorised: true,
        expiresAtIso: new Date(1_060_000).toISOString(),
      });
      expect(c.challengeId).toBe(qrChallengeId(scope, 's1', USER, 'i1'));
    });

    it.each([null, 0, -5, Number.NaN])(
      'refuses without an approved lifetime (%p)',
      (ttl) => {
        const e = thrown(() =>
          buildQrChallenge(
            scope,
            's1',
            actor(),
            ctx({ challengeTtlSeconds: ttl }),
            'i',
            0,
          ),
        );
        expect(e.response.code).toBe(
          ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
        );
      },
    );

    it('refuses an unassigned issuer or one lacking the capability', () => {
      for (const [a, c] of [
        [actor(), ctx({ issuerAssigned: false })],
        [actor({ roles: ['student'] }), ctx()],
      ] as const) {
        const e = thrown(() => buildQrChallenge(scope, 's1', a, c, 'i', 0));
        expect(e.response.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED);
        expect(e.message).toBe('Issuer is not authorised');
      }
    });

    it('refuses an inactive session', () => {
      const e = thrown(() =>
        buildQrChallenge(
          scope,
          's1',
          actor(),
          ctx({ sessionActive: false }),
          'i',
          0,
        ),
      );
      expect(e.message).toBe('Session is not active');
    });

    it('views expose only the allowlisted challenge fields', () => {
      const c = buildQrChallenge(scope, 's1', actor(), ctx(), 'i1', 0);
      expect(qrChallengeView(c)).toEqual({
        challenge_id: c.challengeId,
        session_id: 's1',
        offering_id: 'off',
        expires_at: c.expiresAtIso,
      });
    });

    const dto = {
      intent_id: 'in',
      challenge_id: 'ch',
      response_nonce: 'n',
      claimed_captured_at: '2026-01-01T00:00:00Z',
    };
    const stored = { signalId: 'sig', receivedAtIso: '2026-01-01T00:00:01Z' };

    it('review verdicts map to accepted evidence that never records presence', () => {
      const review = {
        outcome: 'review',
        correctionPreserved: true,
        risk: true,
      } as never;
      expect(qrResponseView(stored, review)).toEqual({
        signal_id: 'sig',
        records_presence: false,
        received_at: stored.receivedAtIso,
        outcome: 'review',
        code: null,
        reason: null,
        correction_preserved: true,
        risk_flag: true,
      });
      expect(qrResponseWrite(dto, USER, 'key', review)).toMatchObject({
        outcome: 'accepted_as_evidence',
        reason: null,
        riskFlags: ['risk'],
        correctionPreserved: true,
        learnerId: USER,
        idempotencyKey: 'key',
      });
      const quiet = {
        outcome: 'review',
        correctionPreserved: false,
        risk: false,
      } as never;
      expect(qrResponseWrite(dto, USER, 'key', quiet).riskFlags).toEqual([]);
    });

    it('rejected verdicts carry code and reason, preserve no correction', () => {
      const rejected = {
        outcome: 'rejected',
        code: 'X',
        reason: 'expired',
      } as never;
      expect(qrResponseView(stored, rejected)).toMatchObject({
        outcome: 'rejected',
        code: 'X',
        reason: 'expired',
        correction_preserved: null,
        risk_flag: null,
        records_presence: false,
      });
      expect(qrResponseWrite(dto, USER, 'key', rejected)).toMatchObject({
        outcome: 'rejected',
        reason: 'expired',
        riskFlags: ['expired'],
        correctionPreserved: false,
      });
    });
  });

  describe('nfc', () => {
    it('maps the wire dto to a batch scoped by the server, not the payload', () => {
      const batch = toNfcBatch(scope, {
        reader_id: 'rd',
        session_id: 's1',
        tamper_evident: true,
        organization_id: OTHER,
        signals: [
          {
            sequence: 1,
            card_uid: 'uid',
            claimed_principal_id: 'p',
            session_id: 's1',
            challenge_id: 'c',
          },
        ],
      } as never);
      expect(batch).toEqual({
        readerId: 'rd',
        tenantId: TENANT,
        schoolId: SCHOOL,
        sessionId: 's1',
        tamperEvident: true,
        signals: [
          {
            sequence: 1,
            cardUid: 'uid',
            claimedPrincipalId: 'p',
            sessionId: 's1',
            challengeId: 'c',
          },
        ],
      });
    });

    it('batch view never commits a mark and always retains evidence', () => {
      const view = nfcBatchView(
        'b1',
        { readerId: 'rd', sessionId: 's1' } as never,
        {
          code: 'OK',
          signals: [
            { sequence: 1, outcome: 'accepted', reason: null, extra: 'x' },
          ],
        } as never,
      );
      expect(view).toEqual({
        batch_id: 'b1',
        reader_id: 'rd',
        session_id: 's1',
        code: 'OK',
        signals: [
          {
            sequence: 1,
            outcome: 'accepted',
            reason: null,
            commits_mark: false,
            evidence_retained: true,
          },
        ],
      });
    });
  });

  describe('biometric', () => {
    it('is denied by default, naming every unapproved prerequisite', () => {
      expect(Object.isFrozen(BIOMETRIC_APPROVALS_NONE)).toBe(true);
      const e = thrown(() => assertBiometricActivation());
      expect(e.response.code).toBe(
        ErrorCode.TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING,
      );
      expect(e.message).toContain('legalBasis');
      expect(e.message).toContain('humanCorrectionAppeal');
    });
    it('stays denied while any single prerequisite is missing', () => {
      const all = {
        legalBasis: true,
        necessityProportionality: true,
        accessibleAlternative: true,
        templateCustody: true,
        retentionDeletion: true,
        livenessErrorBiasEvidence: true,
        deviceProviderThreatModel: true,
        humanCorrectionAppeal: false,
      };
      expect(thrown(() => assertBiometricActivation(all)).message).toContain(
        'humanCorrectionAppeal',
      );
    });
    it('allows activation only when every prerequisite is approved', () => {
      expect(() =>
        assertBiometricActivation({
          legalBasis: true,
          necessityProportionality: true,
          accessibleAlternative: true,
          templateCustody: true,
          retentionDeletion: true,
          livenessErrorBiasEvidence: true,
          deviceProviderThreatModel: true,
          humanCorrectionAppeal: true,
        }),
      ).not.toThrow();
    });
  });
});
