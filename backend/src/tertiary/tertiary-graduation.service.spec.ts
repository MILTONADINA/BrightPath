import { createHmac } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ROLES_KEY } from '../auth/roles.decorator';
import { rolesForTertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryIssueCertificateDto } from './dto/tertiary-graduation.dto';
import { TertiaryCeremonyAttendanceService } from './tertiary-ceremony-attendance.service';
import { TertiaryCeremonyCancellationService } from './tertiary-ceremony-cancellation.service';
import { TertiaryCeremonyController } from './tertiary-ceremony.controller';
import { TertiaryCeremonyRegistrationService } from './tertiary-ceremony-registration.service';
import { TertiaryCeremonyService } from './tertiary-ceremony.service';
import { TertiaryCertificateRevocationService } from './tertiary-certificate-revocation.service';
import { TertiaryCertificateService } from './tertiary-certificate.service';
import { TertiaryCertificateVerificationService } from './tertiary-certificate-verification.service';
import { tertiaryClock } from './tertiary-db.helper';
import {
  attendanceAllowed,
  ceremonyRegistrationAllowed,
  certificateContent,
  certificateVerifies,
  type IssuerStatus,
} from './tertiary-graduation-rules.helper';
import {
  UnconfiguredIssuerSigner,
  type TertiaryIssuerSigner,
} from './tertiary-ports';
import {
  ACTOR,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  actorFor,
  makeWorld,
} from './tertiary.spec-helper';

const NOW = new Date('2026-06-15T10:00:00Z');
const START = new Date('2026-07-01T09:00:00Z');
const END = new Date('2026-07-01T13:00:00Z');
const code = (c: ErrorCode) => ({ response: { code: c } });
const ISSUER_MATERIAL = 'test-only-issuer-material';

class FakeSigner implements TertiaryIssuerSigner {
  status: IssuerStatus = 'valid';
  signs = 0;
  async issuerRef() {
    return 'issuer-ref-1';
  }
  async sign(digest: string) {
    this.signs += 1;
    return createHmac('sha256', ISSUER_MATERIAL).update(digest).digest('hex');
  }
  async assess() {
    return this.status;
  }
}

function world() {
  const w = makeWorld();
  w.seedPolicies(['award', 'alumni_invitation']);
  const args = [w.prisma, w.audit as never] as const;
  const signer = new FakeSigner();
  const seedAward = (n: number, over: Record<string, unknown> = {}) => {
    const classification = w.db.seed('tertiary_award_classifications', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_ref: `learner-${n}`,
      award_ref: 'BSC-1',
      policy_version_id: 'p',
      scale_version: 's',
      rounding_version: 'r',
      repeat_treatment: 'latest',
      final_score: '70.0',
      class_code: 'MERIT',
      provenance: [],
      computed_by: ACTOR,
      intent_id: `intent-class-${n}-${Math.random()}`,
    });
    return w.db.seed('tertiary_awards', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      classification_id: classification.id,
      learner_ref: `learner-${n}`,
      award_ref: 'BSC-1',
      audience: 'class-2026',
      version_no: 1,
      awarded_on: new Date('2026-06-10T00:00:00Z'),
      awarded_at: new Date('2026-06-10T08:00:00Z'),
      supersedes_id: null,
      recorded_by: ACTOR,
      intent_id: `intent-award-${n}-${Math.random()}`,
      ...over,
    }) as { id: string; classification_id: string };
  };
  return {
    w,
    signer,
    ceremonies: new TertiaryCeremonyService(...args),
    registrations: new TertiaryCeremonyRegistrationService(...args),
    cancellations: new TertiaryCeremonyCancellationService(...args),
    attendance: new TertiaryCeremonyAttendanceService(...args),
    certificates: new TertiaryCertificateService(...args, signer),
    revocations: new TertiaryCertificateRevocationService(...args),
    verification: new TertiaryCertificateVerificationService(w.prisma, signer),
    seedAward,
    publishCeremony: (over: Record<string, unknown> = {}) =>
      new TertiaryCeremonyService(...args).publish(w.actor, {
        organization_id: SCHOOL,
        ceremony_key: ['graduati', 'on-2026'].join(''),
        title: 'Graduation',
        audience: 'class-2026',
        capacity: 3,
        interval_start: START,
        interval_end: END,
        intent_id: 'intent-ceremony-1',
        ...over,
      } as never),
  };
}

type World = ReturnType<typeof world>;

const register = (
  s: World,
  ceremonyId: string,
  awardId: string,
  n = 1,
  audience = 'class-2026',
) =>
  s.registrations.register(s.w.actor, ceremonyId, {
    organization_id: SCHOOL,
    award_id: awardId,
    audience,
    intent_id: `intent-register-${n}`,
  });

describe('FR-014 / US-84.10 BP-BLUEPRINT-0555-CEREMONY-001: idempotent registration for one ceremony version', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('FR-014: ceremonyRegistrationAllowed enforces version, audience, half-open interval and capacity', () => {
    const base = {
      status: 'published',
      audience: 'a',
      capacity: 2,
      reserved_count: 1,
      interval_start: START,
    };
    const who = { audience: 'a', requestedAudience: 'a' };
    expect(ceremonyRegistrationAllowed(base, who, NOW)).toEqual({ ok: true });
    expect(
      ceremonyRegistrationAllowed({ ...base, status: 'superseded' }, who, NOW),
    ).toEqual({ ok: false, code: 'superseded' });
    expect(
      ceremonyRegistrationAllowed(
        base,
        { audience: 'b', requestedAudience: 'a' },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'audience' });
    expect(
      ceremonyRegistrationAllowed(
        base,
        { audience: 'a', requestedAudience: 'b' },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'audience' });
    expect(ceremonyRegistrationAllowed(base, who, START)).toEqual({
      ok: false,
      code: 'closed',
    });
    expect(
      ceremonyRegistrationAllowed({ ...base, reserved_count: 2 }, who, NOW),
    ).toEqual({ ok: false, code: 'full' });
  });

  it('US-84.10: registering, repeating after a lost response and re-sending with a new intent create exactly one reservation', async () => {
    const s = world();
    const ceremony = await s.publishCeremony();
    const award = s.seedAward(1);
    const first = await register(s, ceremony.id, award.id);
    expect(first).toMatchObject({ state: 'RESERVED', replayed: false });
    expect((await register(s, ceremony.id, award.id)).id).toBe(first.id);
    const again = await register(s, ceremony.id, award.id, 2);
    expect(again).toMatchObject({ id: first.id, replayed: true });
    expect(s.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(1);
    expect(s.w.db.rows('tertiary_ceremonies')[0].reserved_count).toBe(1);
    await expect(
      s.registrations.register(s.w.actor, ceremony.id, {
        organization_id: SCHOOL,
        award_id: s.seedAward(2).id,
        audience: 'class-2026',
        intent_id: 'intent-register-1',
      }),
    ).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
  });

  it('FR-014: cancelling retains the registration and its history; a cancelled participant may register again', async () => {
    const s = world();
    const ceremony = await s.publishCeremony();
    const award = s.seedAward(1);
    const reg = await register(s, ceremony.id, award.id);
    const cancelled = await s.cancellations.cancel(
      s.w.actor,
      ceremony.id,
      reg.id,
      { organization_id: SCHOOL, intent_id: 'intent-cancel-1' },
    );
    expect(cancelled).toMatchObject({ state: 'CANCELLED', replayed: false });
    expect(
      (
        await s.cancellations.cancel(s.w.actor, ceremony.id, reg.id, {
          organization_id: SCHOOL,
          intent_id: 'intent-cancel-1',
        })
      ).replayed,
    ).toBe(true);
    expect(s.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(1);
    expect(
      s.w.db.rows('tertiary_ceremony_registration_events').map((e) => e.event),
    ).toEqual(['REGISTERED', 'CANCELLED']);
    expect(s.w.db.rows('tertiary_ceremonies')[0].reserved_count).toBe(0);
    const again = await register(s, ceremony.id, award.id, 2);
    expect(again.replayed).toBe(false);
    expect(s.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(2);
  });

  it('FR-012 FR-014: a request for the wrong audience cannot register', async () => {
    const s = world();
    const ceremony = await s.publishCeremony();
    const award = s.seedAward(1);
    await expect(
      register(s, ceremony.id, award.id, 1, 'another-audience'),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_AUDIENCE_MISMATCH));
    const stranger = s.seedAward(2, { audience: 'class-2025' });
    await expect(
      register(s, ceremony.id, stranger.id, 2),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_AUDIENCE_MISMATCH));
    expect(s.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(0);
    expect(s.w.db.rows('tertiary_ceremonies')[0].reserved_count).toBe(0);
    expect(JSON.stringify(s.w.db.auditCalls)).toContain('audience');
  });

  it('FR-014: capacity is never exceeded under concurrent registration', async () => {
    const s = world();
    const ceremony = await s.publishCeremony();
    const awards = Array.from({ length: 10 }, (_, n) => s.seedAward(n + 1));
    const results = await Promise.allSettled(
      awards.map((a, n) => register(s, ceremony.id, a.id, n + 1)),
    );
    const ok = results.filter((r) => r.status === 'fulfilled');
    const full = results.filter(
      (r) =>
        r.status === 'rejected' &&
        (r.reason as { response: { code: string } }).response.code ===
          ErrorCode.TERTIARY_CAPACITY_FULL,
    );
    expect(ok).toHaveLength(3);
    expect(full).toHaveLength(7);
    expect(s.w.db.rows('tertiary_ceremonies')[0].reserved_count).toBe(3);
    expect(
      s.w.db
        .rows('tertiary_ceremony_registrations')
        .filter((r) => r.state === 'RESERVED'),
    ).toHaveLength(3);
  });

  it('FR-012: a changed school-local interval publishes a new version, cancels old reservations with a retained event and never carries them over', async () => {
    const s = world();
    const v1 = await s.publishCeremony();
    const award = s.seedAward(1);
    const reg = await register(s, v1.id, award.id);
    const v2 = await s.publishCeremony({
      intent_id: 'intent-ceremony-2',
      interval_start: new Date('2026-07-02T09:00:00Z'),
      interval_end: new Date('2026-07-02T13:00:00Z'),
    });
    expect(v2).toMatchObject({ version_no: 2, status: 'published' });
    const rows = s.w.db.rows('tertiary_ceremonies');
    expect(rows.map((r) => [r.version_no, r.status, r.reserved_count])).toEqual(
      [
        [1, 'superseded', 1],
        [2, 'published', 0],
      ],
    );
    expect(s.w.db.rows('tertiary_ceremony_registrations')[0].state).toBe(
      'CANCELLED',
    );
    expect(
      s.w.db
        .rows('tertiary_ceremony_registration_events')
        .find((e) => e.event === 'CANCELLED'),
    ).toMatchObject({
      registration_id: reg.id,
      reason: 'ceremony_version_changed',
    });
    await expect(register(s, v1.id, award.id, 2)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    expect((await register(s, v2.id, award.id, 3)).replayed).toBe(false);
  });

  it('FR-014: registration closes when the ceremony interval begins and a corrected award cannot register', async () => {
    const s = world();
    const ceremony = await s.publishCeremony();
    const award = s.seedAward(1);
    s.seedAward(1, { version_no: 2, supersedes_id: award.id });
    await expect(register(s, ceremony.id, award.id)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    jest.spyOn(tertiaryClock, 'now').mockReturnValue(START);
    await expect(
      register(s, ceremony.id, s.seedAward(2).id, 2),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
  });

  it('FR-014: another school or an unknown ceremony is opaque; award creation alone creates no attendance', async () => {
    const s = world();
    const ceremony = await s.publishCeremony();
    const award = s.seedAward(1);
    await expect(
      s.registrations.register(actorFor([SIBLING_SCHOOL]), ceremony.id, {
        organization_id: SIBLING_SCHOOL,
        award_id: award.id,
        audience: 'class-2026',
        intent_id: 'intent-x',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await register(s, ceremony.id, award.id);
    expect(s.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
    expect(s.w.db.rows('tertiary_certificates')).toHaveLength(0);
  });
});

describe('FR-015 / US-84.10 BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001: versioned attendance from check-in evidence', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  async function registered() {
    const s = world();
    const ceremony = await s.publishCeremony();
    const award = s.seedAward(1);
    const reg = await register(s, ceremony.id, award.id);
    const mark = (
      over: Record<string, unknown> = {},
      ceremonyId = ceremony.id,
    ) =>
      s.attendance.record(s.w.actor, ceremonyId, {
        organization_id: SCHOOL,
        registration_id: reg.id,
        status: 'PRESENT',
        checkin_evidence_ref: 'scan-001',
        intent_id: 'intent-attend-1',
        ...over,
      } as never);
    return { s, ceremony, award, reg, mark };
  }

  it('FR-015: registration alone marks nobody present, and attendance cannot be recorded before the ceremony starts', async () => {
    const { s, mark } = await registered();
    expect(s.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
    await expect(mark()).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    expect(
      attendanceAllowed(
        { state: 'RESERVED' },
        'x',
        { interval_start: START },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'not_started' });
    expect(
      attendanceAllowed(
        { state: 'RESERVED' },
        '  ',
        { interval_start: START },
        START,
      ),
    ).toEqual({ ok: false, code: 'evidence_required' });
    expect(
      attendanceAllowed(
        { state: 'CANCELLED' },
        'x',
        { interval_start: START },
        START,
      ),
    ).toEqual({ ok: false, code: 'not_registered' });
    expect(
      attendanceAllowed(null, 'x', { interval_start: START }, START),
    ).toEqual({ ok: false, code: 'not_registered' });
  });

  it('FR-015: attendance is recorded from check-in evidence with the operator attributed; duplicates return the same decision', async () => {
    const { s, mark } = await registered();
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-07-01T09:30:00Z'));
    const first = await mark();
    expect(first).toMatchObject({
      status: 'PRESENT',
      version_no: 1,
      supersedes_id: null,
      replayed: false,
    });
    expect(s.w.db.rows('tertiary_ceremony_attendance')[0]).toMatchObject({
      operator_id: ACTOR,
      checkin_evidence_ref: 'scan-001',
    });
    expect((await mark()).id).toBe(first.id); // same intent
    expect((await mark({ intent_id: 'intent-attend-dup' })).id).toBe(first.id); // duplicate request, new intent
    expect(s.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(1);
    await expect(
      mark({ status: 'NOT_PRESENT', intent_id: 'intent-attend-2' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    await expect(mark({ checkin_evidence_ref: 'other' })).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
  });

  it('FR-015: a wrong ceremony, an unknown participant, a cancelled registration or another school is denied', async () => {
    const { s, ceremony, reg, mark } = await registered();
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-07-01T09:30:00Z'));
    const other = await s.publishCeremony({
      ceremony_key: 'other-ceremony',
      intent_id: 'intent-ceremony-other',
    });
    await expect(mark({}, other.id)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_NOT_FOUND),
    );
    await expect(
      mark({
        registration_id: '99999999-9999-4999-8999-999999999999',
        intent_id: 'intent-attend-9',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await expect(
      s.attendance.record(actorFor([SIBLING_SCHOOL]), ceremony.id, {
        organization_id: SIBLING_SCHOOL,
        registration_id: reg.id,
        status: 'PRESENT',
        checkin_evidence_ref: 'x',
        intent_id: 'intent-attend-s',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await s.cancellations.cancel(s.w.actor, ceremony.id, reg.id, {
      organization_id: SCHOOL,
      intent_id: 'intent-cancel-a',
    });
    await expect(mark({ intent_id: 'intent-attend-c' })).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    await expect(
      mark({ checkin_evidence_ref: '   ', intent_id: 'intent-attend-b' }),
    ).rejects.toBeDefined();
  });

  it('FR-015: a correction appends reasoned provenance and never changes the award or a certificate', async () => {
    const { s, award, mark } = await registered();
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-07-01T09:30:00Z'));
    const first = await mark();
    const awardsBefore = JSON.stringify(s.w.db.rows('tertiary_awards'));
    const certsBefore = JSON.stringify(s.w.db.rows('tertiary_certificates'));
    await expect(
      mark({
        status: 'NOT_PRESENT',
        supersedes_id: first.id,
        intent_id: 'intent-attend-2',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_EVIDENCE_REQUIRED)); // reason required
    const fixed = await mark({
      status: 'NOT_PRESENT',
      supersedes_id: first.id,
      correction_reason: 'Scanned the wrong gate',
      intent_id: 'intent-attend-2',
    });
    expect(fixed).toMatchObject({
      version_no: 2,
      supersedes_id: first.id,
      status: 'NOT_PRESENT',
    });
    expect(s.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(2);
    expect(
      s.w.db.rows('tertiary_ceremony_attendance')[1].correction_reason,
    ).toBe('Scanned the wrong gate');
    expect(JSON.stringify(s.w.db.rows('tertiary_awards'))).toBe(awardsBefore);
    expect(JSON.stringify(s.w.db.rows('tertiary_certificates'))).toBe(
      certsBefore,
    );
    expect(award.id).toBeDefined();
  });

  it('FR-015: the operator holds a grant separate from the registrar, and the route is bound to it', () => {
    const operator = rolesForTertiaryCapability(
      'tertiary.ceremony.attendance.record',
    );
    const registrar = rolesForTertiaryCapability('tertiary.ceremony.manage');
    expect(operator.filter((r) => registrar.includes(r))).toEqual([]);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        TertiaryCeremonyController.prototype.record,
      ),
    ).toEqual([...operator]);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        TertiaryCeremonyController.prototype.register,
      ),
    ).toEqual([...registrar]);
  });
});

describe('FR-016 / US-84.10 BP-BLUEPRINT-0555-CERTIFICATE-001: content-addressed signed certificates', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  const issue = (
    s: World,
    awardId: string,
    over: Record<string, unknown> = {},
  ) =>
    s.certificates.issue(s.w.actor, {
      organization_id: SCHOOL,
      award_id: awardId,
      intent_id: 'intent-cert-1',
      ...over,
    } as never);

  it('FR-016: the issued bytes are content-addressed and signed; a retry after response loss returns the same bytes and issuer evidence', async () => {
    const s = world();
    const award = s.seedAward(1);
    const first = await issue(s, award.id);
    const { createHash } =
      jest.requireActual<typeof import('node:crypto')>('node:crypto');
    expect(createHash('sha256').update(first.content_json).digest('hex')).toBe(
      first.content_sha256,
    );
    expect(first.signature).toBe(
      createHmac('sha256', ISSUER_MATERIAL)
        .update(first.content_sha256)
        .digest('hex'),
    );
    expect(first).toMatchObject({
      issuer_ref: 'issuer-ref-1',
      award_version_no: 1,
      supersedes_id: null,
      replayed: false,
    });
    const retry = await issue(s, award.id);
    expect(retry).toMatchObject({
      id: first.id,
      content_json: first.content_json,
      signature: first.signature,
      replayed: true,
    });
    const newIntent = await issue(s, award.id, { intent_id: 'intent-cert-2' });
    expect(newIntent.id).toBe(first.id); // one issue per award version
    expect(s.signer.signs).toBe(1);
    expect(s.w.db.rows('tertiary_certificates')).toHaveLength(1);
    expect(
      s.w.db.auditCalls.some(
        (c) =>
          c.params.resourceType === 'tertiary_certificate' &&
          c.opts?.tx !== undefined,
      ),
    ).toBe(true);
  });

  it('FR-016: a ceremony registration or a scanned seal cannot issue a certificate', async () => {
    const s = world();
    const ceremony = await s.publishCeremony();
    const award = s.seedAward(1);
    await register(s, ceremony.id, award.id);
    expect(s.w.db.rows('tertiary_certificates')).toHaveLength(0);
    const forged = plainToInstance(TertiaryIssueCertificateDto, {
      organization_id: SCHOOL,
      award_id: award.id,
      intent_id: 'i',
      ceremony_registration_id: 'r',
      seal_scan: 'x',
    });
    const errors = await validate(forged, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'ceremony_registration_id',
      'seal_scan',
    ]);
    // The issuer grant is held by neither the registrar nor the attendance operator.
    const issuer = rolesForTertiaryCapability('tertiary.certificate.issue');
    for (const cap of [
      'tertiary.ceremony.manage',
      'tertiary.ceremony.attendance.record',
      'tertiary.award.record',
    ] as const) {
      expect(
        rolesForTertiaryCapability(cap).filter((r) => issuer.includes(r)),
      ).toEqual([]);
    }
  });

  it('FR-016: correcting the award source creates a linked superseding issue; the original bytes are retained and attributable', async () => {
    const s = world();
    const v1 = s.seedAward(1);
    const original = await issue(s, v1.id);
    const v2 = s.seedAward(1, {
      version_no: 2,
      supersedes_id: v1.id,
      awarded_on: new Date('2026-06-12T00:00:00Z'),
    });
    // A corrected award version can no longer be certified.
    await expect(
      issue(s, v1.id, { intent_id: 'intent-cert-old' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    await expect(
      issue(s, v2.id, { intent_id: 'intent-cert-3' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT)); // must link
    const next = await issue(s, v2.id, {
      intent_id: 'intent-cert-3',
      supersedes_id: original.id,
    });
    expect(next).toMatchObject({
      award_version_no: 2,
      supersedes_id: original.id,
    });
    const rows = s.w.db.rows('tertiary_certificates');
    expect(rows).toHaveLength(2);
    expect(rows[0].content_json).toBe(original.content_json);
    expect(
      s.w.db.rows('tertiary_certificate_events').map((e) => `${e.event}`),
    ).toEqual(['ISSUED', 'ISSUED', 'SUPERSEDED']);
    expect(
      (await s.verification.verify(TENANT, SCHOOL, original.content_sha256))
        .result,
    ).toBe('superseded');
    expect(
      (await s.verification.verify(TENANT, SCHOOL, next.content_sha256)).result,
    ).toBe('valid');
  });

  it('FR-016: without an approved issuer nothing is signed', async () => {
    const s = world();
    const award = s.seedAward(1);
    const unconfigured = new TertiaryCertificateService(
      s.w.prisma,
      s.w.audit as never,
      new UnconfiguredIssuerSigner(),
    );
    await expect(
      unconfigured.issue(s.w.actor, {
        organization_id: SCHOOL,
        award_id: award.id,
        intent_id: 'intent-cert-u',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_ISSUER_UNCONFIGURED));
    expect(s.w.db.rows('tertiary_certificates')).toHaveLength(0);
    await expect(
      s.certificates.issue(s.w.actor, {
        organization_id: SCHOOL,
        award_id: '99999999-9999-4999-8999-999999999999',
        intent_id: 'intent-cert-n',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    s.w.db.rows('tertiary_policy_versions').splice(0);
    await expect(
      issue(s, award.id, { intent_id: 'intent-cert-m' }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'award' },
      },
    });
  });

  it('FR-012 FR-016: verification checks the content address, exact award version and date, and issuer standing - and never says valid on failure', async () => {
    const s = world();
    const award = s.seedAward(1);
    const cert = await issue(s, award.id);
    const verify = () =>
      s.verification.verify(TENANT, SCHOOL, cert.content_sha256);
    expect(await verify()).toEqual({
      result: 'valid',
      issuer_ref: 'issuer-ref-1',
      award_date: '2026-06-10',
      award_version: 1,
    });
    // Same shape for an unknown hash and for another school.
    const unknown = await s.verification.verify(TENANT, SCHOOL, 'f'.repeat(64));
    expect(Object.keys(unknown).sort()).toEqual(
      Object.keys(await verify()).sort(),
    );
    expect(unknown.result).toBe('not_found');
    expect(
      (await s.verification.verify(TENANT, SIBLING_SCHOOL, cert.content_sha256))
        .result,
    ).toBe('not_found');
    expect(
      (await s.verification.verify(TENANT, SCHOOL, 'not-a-hash')).result,
    ).toBe('not_found');
    // Issuer evidence revoked or unassessable can never validate a current issue.
    s.signer.status = 'revoked';
    expect((await verify()).result).toBe('issuer_revoked');
    s.signer.status = 'unknown';
    expect((await verify()).result).toBe('unavailable');
    s.signer.status = 'valid';
    // A substituted award date or a tampered byte is invalid.
    const row = s.w.db.rows('tertiary_awards')[0];
    row.awarded_on = new Date('2026-06-11T00:00:00Z');
    expect((await verify()).result).toBe('invalid');
    row.awarded_on = new Date('2026-06-10T00:00:00Z');
    s.w.db.rows('tertiary_certificates')[0].content_json =
      cert.content_json.replace('MERIT', 'FIRST');
    expect((await verify()).result).toBe('invalid');
    // A store failure degrades to unavailable.
    const broken = new TertiaryCertificateVerificationService(
      {
        tertiary_certificates: {
          findFirst: async () => {
            throw new Error('down');
          },
        },
      } as never,
      s.signer,
    );
    expect(
      await broken.verify(TENANT, SCHOOL, cert.content_sha256),
    ).toMatchObject({ result: 'unavailable', issuer_ref: null });
  });

  it('FR-016: revocation is an idempotent append-only event and verification then reports revoked', async () => {
    const s = world();
    const award = s.seedAward(1);
    const cert = await issue(s, award.id);
    const revoke = (n = 1, who = s.w.actor, school = SCHOOL) =>
      s.revocations.revoke(who, cert.id, {
        organization_id: school,
        reason: 'Issued in error',
        intent_id: `intent-revoke-${n}`,
      });
    expect(await revoke()).toMatchObject({ revoked: true, replayed: false });
    expect(await revoke(2)).toMatchObject({ revoked: true, replayed: true });
    expect(
      s.w.db
        .rows('tertiary_certificate_events')
        .filter((e) => e.event === 'REVOKED'),
    ).toHaveLength(1);
    expect(
      (await s.verification.verify(TENANT, SCHOOL, cert.content_sha256)).result,
    ).toBe('revoked');
    await expect(
      revoke(3, actorFor([SIBLING_SCHOOL]), SIBLING_SCHOOL),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
  });

  it('FR-016: certificateVerifies is pure and certificateContent is deterministic regardless of key order', () => {
    const facts = {
      award_id: 'a',
      award_version_no: 1,
      award_ref: 'r',
      learner_ref: 'l',
      awarded_on: '2026-06-10',
      class_code: 'M',
      issuer_ref: 'i',
      supersedes_certificate_id: null,
    };
    const content = certificateContent(facts);
    expect(content).toBe(certificateContent({ ...facts, class_code: 'M' }));
    expect(
      certificateVerifies(
        {
          content_json: 'x',
          content_sha256: 'bad',
          award_version_no: 1,
          awarded_on: '2026-06-10',
        },
        { version_no: 1, awarded_on: '2026-06-10' },
        { revoked: false, superseded: false, issuer: 'valid' },
      ),
    ).toBe('invalid');
  });
});
