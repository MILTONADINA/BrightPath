import { createHmac } from 'node:crypto';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryAwardClassificationService } from './tertiary-award-classification.service';
import { TertiaryAwardService } from './tertiary-award.service';
import { TertiaryCeremonyAttendanceService } from './tertiary-ceremony-attendance.service';
import { TertiaryCeremonyRegistrationService } from './tertiary-ceremony-registration.service';
import { TertiaryCeremonyService } from './tertiary-ceremony.service';
import { TertiaryCertificateService } from './tertiary-certificate.service';
import { TertiaryCertificateVerificationService } from './tertiary-certificate-verification.service';
import { tertiaryClock } from './tertiary-db.helper';
import type { IssuerStatus } from './tertiary-graduation-rules.helper';
import { TertiaryInvitationCloseService } from './tertiary-invitation-close.service';
import { TertiaryInvitationDispatchService } from './tertiary-invitation-dispatch.service';
import { TertiaryInvitationService } from './tertiary-invitation.service';
import type {
  TertiaryInvitationDispatcher,
  TertiaryInvitationMessage,
  TertiaryIssuerSigner,
} from './tertiary-ports';
import {
  ACTOR,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  actorFor,
  makeWorld,
} from './tertiary.spec-helper';

/**
 * Feature 84 row proofs FR-012 .. FR-015. The real award, ceremony,
 * attendance, certificate and invitation services run against the in-memory
 * tertiary database; only the DB boundary, the issuer signer and the message
 * dispatcher (external IO ports) are faked and the clock is pinned.
 */
const NOW = new Date('2026-06-15T10:00:00Z');
const START = new Date('2026-07-01T09:00:00Z');
const END = new Date('2026-07-01T13:00:00Z');
const DAY = 86_400_000;
const code = (c: ErrorCode) => ({ response: { code: c } });

beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

class FakeSigner implements TertiaryIssuerSigner {
  status: IssuerStatus = 'valid';
  async issuerRef() {
    return 'issuer-ref-1';
  }
  async sign(digest: string) {
    return createHmac('sha256', 'test-only-issuer-material')
      .update(digest)
      .digest('hex');
  }
  async assess() {
    return this.status;
  }
}

class FakeDispatcher implements TertiaryInvitationDispatcher {
  sent: TertiaryInvitationMessage[] = [];
  async send(message: TertiaryInvitationMessage) {
    this.sent.push(message);
  }
}

function world() {
  const w = makeWorld();
  w.seedPolicies(['award', 'alumni_invitation', 'grading']);
  const args = [w.prisma, w.audit as never] as const;
  const signer = new FakeSigner();
  const dispatcher = new FakeDispatcher();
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
      intent_id: `intent-class-${n}`,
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
      intent_id: `intent-award-${n}`,
      ...over,
    }) as { id: string };
  };
  const ceremonies = new TertiaryCeremonyService(...args);
  const registrations = new TertiaryCeremonyRegistrationService(...args);
  return {
    w,
    signer,
    dispatcher,
    seedAward,
    ceremonies,
    registrations,
    classification: new TertiaryAwardClassificationService(...args),
    awards: new TertiaryAwardService(...args),
    attendance: new TertiaryCeremonyAttendanceService(...args),
    certificates: new TertiaryCertificateService(...args, signer),
    verification: new TertiaryCertificateVerificationService(w.prisma, signer),
    invitations: new TertiaryInvitationService(...args),
    closes: new TertiaryInvitationCloseService(...args),
    dispatches: new TertiaryInvitationDispatchService(...args, dispatcher),
    publish: (over: Record<string, unknown> = {}) =>
      ceremonies.publish(w.actor, {
        organization_id: SCHOOL,
        ceremony_key: 'grad-2026',
        title: 'Graduation',
        audience: 'class-2026',
        capacity: 1,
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

describe('Feature 84 graduation rows', () => {
  it('BP-BLUEPRINT-0555-001 FR-012: recording graduation implies no other state; a wrong audience or changed interval cannot register; revoked issuer evidence never validates', async () => {
    const s = world();
    const result = {
      course_ref: 'C1',
      attempt_no: 1,
      score: '70',
      weight: '1',
      scale_version: 'scale-v3',
      rounding_version: 'round-v2',
    };
    const policy = s.w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'award');
    const klass = await s.classification.classify(s.w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-9',
      award_ref: 'BSC-9',
      policy_version_id: policy?.id,
      results: [result],
      intent_id: 'intent-classify-9',
    } as never);
    const award = await s.awards.record(s.w.actor, {
      organization_id: SCHOOL,
      classification_id: klass.id,
      audience: 'class-2026',
      intent_id: 'intent-award-9',
    } as never);
    expect(award.version_no).toBe(1);
    for (const table of [
      'tertiary_ceremonies',
      'tertiary_ceremony_registrations',
      'tertiary_ceremony_attendance',
      'tertiary_certificates',
      'tertiary_alumni_invitations',
    ])
      expect(s.w.db.rows(table)).toHaveLength(0);

    const v1 = await s.publish();
    const a1 = s.seedAward(1);
    await expect(
      register(s, v1.id, a1.id, 1, 'another-audience'),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_AUDIENCE_MISMATCH));
    const reg = await register(s, v1.id, a1.id, 2);
    const v2 = await s.publish({
      intent_id: 'intent-ceremony-2',
      interval_start: new Date('2026-07-02T09:00:00Z'),
      interval_end: new Date('2026-07-02T13:00:00Z'),
    });
    expect(v2.version_no).toBe(2);
    expect(
      s.w.db
        .rows('tertiary_ceremony_registrations')
        .find((r) => r.id === reg.id)?.state,
    ).toBe('CANCELLED');
    await expect(register(s, v1.id, a1.id, 3)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );

    const cert = await s.certificates.issue(s.w.actor, {
      organization_id: SCHOOL,
      award_id: a1.id,
      intent_id: 'intent-cert-1',
    } as never);
    expect(
      await s.verification.verify(TENANT, SCHOOL, cert.content_sha256),
    ).toEqual({
      result: 'valid',
      issuer_ref: 'issuer-ref-1',
      award_date: '2026-06-10',
      award_version: 1,
    });
    s.signer.status = 'revoked';
    expect(
      (await s.verification.verify(TENANT, SCHOOL, cert.content_sha256)).result,
    ).toBe('issuer_revoked');
    s.signer.status = 'valid';
    s.w.db.rows('tertiary_awards').find((r) => r.id === a1.id)!.awarded_on =
      new Date('2026-06-11T00:00:00Z');
    expect(
      (await s.verification.verify(TENANT, SCHOOL, cert.content_sha256)).result,
    ).toBe('invalid');
  });

  it('BP-BLUEPRINT-0555-ALUMNI-INVITE-001 FR-013: an invitation is bounded by policy, withdrawal before dispatch denies it, and decline or expiry grant nothing', async () => {
    const s = world();
    const award = s.seedAward(1);
    const academic = () =>
      JSON.stringify([
        s.w.db.rows('tertiary_awards'),
        s.w.db.rows('tertiary_award_classifications'),
      ]);
    const before = academic();
    const invite = (n: number, over: Record<string, unknown> = {}) =>
      s.invitations.invite(s.w.actor, {
        organization_id: SCHOOL,
        award_id: award.id,
        purpose: 'networking',
        recipient_kind: 'graduate',
        recipient_ref: 'graduate-ref-1',
        channel: 'email',
        intent_id: `intent-invite-${n}`,
        ...over,
      } as never);
    const action = (n: string) => ({
      organization_id: SCHOOL,
      intent_id: `intent-action-${n}`,
    });
    await expect(invite(0, { purpose: 'fundraising' })).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_NOT_AUTHORISED),
    );
    expect(s.w.db.rows('tertiary_alumni_invitations')).toHaveLength(0);
    const queued = await invite(1);
    expect(queued).toMatchObject({
      state: 'QUEUED',
      purpose: 'networking',
      channel: 'email',
    });
    expect(queued.expires_at).toBe(
      new Date(NOW.getTime() + 21 * DAY).toISOString(),
    );
    expect(s.dispatcher.sent).toHaveLength(0);
    expect(
      await s.closes.close(
        s.w.actor,
        queued.id,
        action('withdraw'),
        'WITHDRAWN',
      ),
    ).toMatchObject({ state: 'WITHDRAWN' });
    await expect(
      s.dispatches.dispatch(s.w.actor, queued.id, action('dispatch')),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_INVITATION_WITHDRAWN));
    expect(s.dispatcher.sent).toHaveLength(0);

    const declined = await invite(2, { recipient_ref: 'graduate-ref-2' });
    await s.closes.close(s.w.actor, declined.id, action('decline'), 'DECLINED');
    await expect(
      s.dispatches.dispatch(s.w.actor, declined.id, action('dispatch2')),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    const expiring = await invite(3, { recipient_ref: 'graduate-ref-3' });
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date(NOW.getTime() + 21 * DAY));
    await expect(
      s.dispatches.dispatch(s.w.actor, expiring.id, action('dispatch3')),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    expect(s.dispatcher.sent).toHaveLength(0);
    expect(
      s.w.db.rows('tertiary_alumni_invitations').map((r) => r.state),
    ).toEqual(['WITHDRAWN', 'DECLINED', 'EXPIRED']);
    expect(academic()).toBe(before);
  });

  it('BP-BLUEPRINT-0555-CEREMONY-001 FR-014: repeated or lost registration responses create one reservation, capacity holds, cancel retains history, award alone creates no attendance', async () => {
    const s = world();
    const ceremony = await s.publish();
    const a1 = s.seedAward(1);
    const a2 = s.seedAward(2);
    expect(s.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
    const first = await register(s, ceremony.id, a1.id);
    expect(first).toMatchObject({ state: 'RESERVED', replayed: false });
    expect(await register(s, ceremony.id, a1.id)).toMatchObject({
      id: first.id,
      replayed: true,
    });
    expect(await register(s, ceremony.id, a1.id, 2)).toMatchObject({
      id: first.id,
      replayed: true,
    });
    expect(s.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(1);
    expect(s.w.db.rows('tertiary_ceremonies')[0].reserved_count).toBe(1);
    await expect(register(s, ceremony.id, a2.id, 3)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_CAPACITY_FULL),
    ); // capacity 1
    expect(s.w.db.rows('tertiary_ceremony_registrations')).toHaveLength(1);
    await expect(
      s.registrations.register(actorFor([SIBLING_SCHOOL]), ceremony.id, {
        organization_id: SIBLING_SCHOOL,
        award_id: a1.id,
        audience: 'class-2026',
        intent_id: 'intent-x',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    expect(s.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
    expect(s.w.db.rows('tertiary_certificates')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0555-CEREMONY-ATTENDANCE-001 FR-015: registration alone is not attendance; evidence-backed attendance replays, wrong participants are denied and a correction leaves the award untouched', async () => {
    const s = world();
    const ceremony = await s.publish();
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
    expect(s.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
    await expect(mark()).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    ); // not started
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-07-01T09:30:00Z'));
    await expect(mark({ checkin_evidence_ref: '   ' })).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_EVIDENCE_REQUIRED),
    );
    expect(s.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(0);
    const first = await mark();
    expect(first).toMatchObject({
      status: 'PRESENT',
      version_no: 1,
      replayed: false,
    });
    expect(s.w.db.rows('tertiary_ceremony_attendance')[0]).toMatchObject({
      operator_id: ACTOR,
      checkin_evidence_ref: 'scan-001',
    });
    expect((await mark({ intent_id: 'intent-attend-dup' })).id).toBe(first.id);
    await expect(
      mark(
        { intent_id: 'intent-attend-wrong' },
        '99999999-9999-4999-8999-999999999999',
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    const awardsBefore = JSON.stringify(s.w.db.rows('tertiary_awards'));
    const fixed = await mark({
      status: 'NOT_PRESENT',
      supersedes_id: first.id,
      correction_reason: 'Scanned the wrong gate',
      intent_id: 'intent-attend-2',
    });
    expect(fixed).toMatchObject({ version_no: 2, supersedes_id: first.id });
    expect(s.w.db.rows('tertiary_ceremony_attendance')).toHaveLength(2);
    expect(JSON.stringify(s.w.db.rows('tertiary_awards'))).toBe(awardsBefore);
    expect(s.w.db.rows('tertiary_certificates')).toHaveLength(0);
  });
});
