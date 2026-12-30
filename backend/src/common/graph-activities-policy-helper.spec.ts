import * as policy from '../activities/graph-activities-policy-helper';
import {
  decideEventChange,
  decideMediaPublish,
  decideParticipation,
  decideRecognitionPublish,
  decideResultCorrection,
  type ConsentState,
  type CustodyState,
  type PolicyDecision,
  type ScanState,
} from '../activities/graph-activities-policy-helper';
import { ErrorCode } from './errors/error-codes';

/**
 * BPA-ACTIVITIES D2 coverage-map anchors (features/feature-03-activities.md,
 * Test Coverage Map). D2 is the non-activating policy-input boundary: each
 * anchor drives the real pure decisions in
 * backend/src/activities/graph-activities-policy-helper.ts exhaustively over
 * their input domains, so a single non-denying combination fails the anchor.
 */

const CONSENTS: ConsentState[] = ['GRANTED', 'MISSING', 'REVOKED'];
const CUSTODIES: CustodyState[] = ['RESOLVED', 'UNRESOLVED'];
const SCANS: ScanState[] = ['USABLE', 'PENDING', 'INFECTED', 'UNKNOWN'];
const GRANTED = 'guardians-of-participants';
const AUDIENCES = [GRANTED, 'public', 'public-website', 'whole-school'];
const GRANTED_AUDIENCES: Array<string | null> = [GRANTED, null];

/** The only fields a policy decision may carry; anything else would be an effect or a label. */
function expectBareDecision(decision: PolicyDecision) {
  expect(Object.keys(decision).sort()).toEqual(
    decision.allowed ? ['allowed'] : ['allowed', 'code'],
  );
}

describe('BPA-ACTIVITIES D2', () => {
  it('BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label', () => {
    // The boundary exposes exactly the five FR-002..FR-006 decisions: nothing
    // derives a recognition, merit, ability or conduct label from a result.
    const exported = Object.keys(policy)
      .filter(
        (k) => typeof (policy as Record<string, unknown>)[k] === 'function',
      )
      .sort();
    expect(exported).toEqual([
      'decideEventChange',
      'decideMediaPublish',
      'decideParticipation',
      'decideRecognitionPublish',
      'decideResultCorrection',
    ]);
    expect(
      exported.some((k) => /merit|conduct|ability|label|rank/i.test(k)),
    ).toBe(false);

    // Recording/correcting a result answers only allow/deny: no projection.
    for (const isConfiguredCorrector of [true, false]) {
      for (const sourceVersion of [1, 2, 3]) {
        for (const currentVersion of [1, 2, 3]) {
          const decision = decideResultCorrection({
            isConfiguredCorrector,
            sourceVersion,
            currentVersion,
          });
          expectBareDecision(decision);
          const expected: PolicyDecision = !isConfiguredCorrector
            ? { allowed: false, code: ErrorCode.ACTIVITY_CORRECTOR_REQUIRED }
            : sourceVersion === currentVersion
              ? { allowed: true }
              : { allowed: false, code: ErrorCode.ACTIVITY_STALE_SOURCE };
          expect(decision).toEqual(expected);
        }
      }
    }

    // A recorded result alone is never recognition consent: without current
    // recognition consent every requested audience is refused.
    for (const consent of ['MISSING', 'REVOKED'] as ConsentState[]) {
      for (const requestedAudience of AUDIENCES) {
        expect(
          decideRecognitionPublish({
            consent,
            requestedAudience,
            grantedAudience: GRANTED,
          }),
        ).toEqual({ allowed: false, code: ErrorCode.ACTIVITY_CONSENT_REVOKED });
      }
    }
  });

  it('BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish', () => {
    for (const baseVersion of [1, 2, 3, 4]) {
      for (const currentVersion of [1, 2, 3, 4]) {
        const decision = decideEventChange({ baseVersion, currentVersion });
        expectBareDecision(decision);
        expect(decision).toEqual(
          baseVersion === currentVersion
            ? { allowed: true }
            : { allowed: false, code: ErrorCode.ACTIVITY_STALE_BASE_VERSION },
        );
      }
    }
    // The schedule decision reads only versions: it has no consent, custody,
    // learner, transport or audience input through which it could grant one.
    expect(decideEventChange.length).toBe(1);
    const extra = {
      baseVersion: 1,
      currentVersion: 1,
      learnerIds: ['learner-1'],
      transportRouteId: 'route-1',
      mediaConsent: 'GRANTED',
      publish: true,
    } as unknown as Parameters<typeof decideEventChange>[0];
    expect(decideEventChange(extra)).toEqual({ allowed: true });
    // A schedule that "carries" media consent still cannot open media or
    // recognition publication: those decisions need their own granted consent.
    expect(
      decideMediaPublish({
        consent: 'MISSING',
        scan: 'USABLE',
        requestedAudience: GRANTED,
        grantedAudience: GRANTED,
      }),
    ).toEqual({ allowed: false, code: ErrorCode.ACTIVITY_CONSENT_REVOKED });
    expect(
      decideParticipation({
        consent: 'MISSING',
        custody: 'RESOLVED',
        learnerActiveInLeaf: true,
      }),
    ).toEqual({ allowed: false, code: ErrorCode.ACTIVITY_CONSENT_MISSING });
  });

  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: Media publication: activity enrollment or a result cannot authorize an image publication', () => {
    let allowed = 0;
    for (const consent of CONSENTS) {
      for (const scan of SCANS) {
        for (const requestedAudience of AUDIENCES) {
          for (const grantedAudience of GRANTED_AUDIENCES) {
            // Enrolment and a result are offered as if they were authority; the
            // decision must ignore them.
            const input = {
              consent,
              scan,
              requestedAudience,
              grantedAudience,
              enrolled: true,
              participationStatus: 'enrolled',
              resultRecorded: true,
            } as unknown as Parameters<typeof decideMediaPublish>[0];
            const decision = decideMediaPublish(input);
            expectBareDecision(decision);
            let expected: PolicyDecision;
            if (consent !== 'GRANTED')
              expected = {
                allowed: false,
                code: ErrorCode.ACTIVITY_CONSENT_REVOKED,
              };
            else if (scan !== 'USABLE')
              expected = {
                allowed: false,
                code: ErrorCode.ACTIVITY_SCAN_UNUSABLE,
              };
            else if (
              grantedAudience === null ||
              requestedAudience !== grantedAudience
            )
              expected = {
                allowed: false,
                code: ErrorCode.ACTIVITY_AUDIENCE_WIDENED,
              };
            else expected = { allowed: true };
            expect(decision).toEqual(expected);
            if (decision.allowed) allowed += 1;
          }
        }
      }
    }
    // Exactly one combination publishes: current consent, usable scan, exact audience.
    expect(allowed).toBe(1);
  });

  it('BP-ACTIVITY-PARTICIPATION-AC-001: Separation control: record an authorized participation/result without publishing name/photo', () => {
    const participation = decideParticipation({
      consent: 'GRANTED',
      custody: 'RESOLVED',
      learnerActiveInLeaf: true,
    });
    const result = decideResultCorrection({
      isConfiguredCorrector: true,
      sourceVersion: 1,
      currentVersion: 1,
    });
    expect(participation).toEqual({ allowed: true });
    expect(result).toEqual({ allowed: true });
    expectBareDecision(participation);
    expectBareDecision(result);

    // An allowed participation and result never carry over into publication:
    // name (recognition) and photo (media) each need their own consent.
    for (const consent of ['MISSING', 'REVOKED'] as ConsentState[]) {
      expect(
        decideRecognitionPublish({
          consent,
          requestedAudience: GRANTED,
          grantedAudience: GRANTED,
        }),
      ).toEqual({ allowed: false, code: ErrorCode.ACTIVITY_CONSENT_REVOKED });
      for (const scan of SCANS) {
        expect(
          decideMediaPublish({
            consent,
            scan,
            requestedAudience: GRANTED,
            grantedAudience: GRANTED,
          }),
        ).toEqual({
          allowed: false,
          code: ErrorCode.ACTIVITY_CONSENT_REVOKED,
        });
      }
    }
    // Decisions are pure: evaluating publication does not alter the participation answer.
    expect(
      decideParticipation({
        consent: 'GRANTED',
        custody: 'RESOLVED',
        learnerActiveInLeaf: true,
      }),
    ).toEqual(participation);
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: Participation record: missing consent/custody/eligibility refuses participation', () => {
    let allowed = 0;
    for (const consent of CONSENTS) {
      for (const custody of CUSTODIES) {
        for (const learnerActiveInLeaf of [true, false]) {
          const decision = decideParticipation({
            consent,
            custody,
            learnerActiveInLeaf,
          });
          expectBareDecision(decision);
          let expected: PolicyDecision;
          if (consent !== 'GRANTED')
            expected = {
              allowed: false,
              code: ErrorCode.ACTIVITY_CONSENT_MISSING,
            };
          else if (custody !== 'RESOLVED')
            expected = {
              allowed: false,
              code: ErrorCode.ACTIVITY_CUSTODY_UNRESOLVED,
            };
          else if (!learnerActiveInLeaf)
            expected = {
              allowed: false,
              code: ErrorCode.ACTIVITY_NOT_ELIGIBLE,
            };
          else expected = { allowed: true };
          expect(decision).toEqual(expected);
          if (decision.allowed) allowed += 1;
        }
      }
    }
    expect(allowed).toBe(1);
  });

  it('BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: Recognition publication: a result can remain private while recognition is withheld', () => {
    let allowed = 0;
    for (const consent of CONSENTS) {
      for (const requestedAudience of AUDIENCES) {
        for (const grantedAudience of GRANTED_AUDIENCES) {
          const decision = decideRecognitionPublish({
            consent,
            requestedAudience,
            grantedAudience,
          });
          expectBareDecision(decision);
          let expected: PolicyDecision;
          if (consent !== 'GRANTED')
            expected = {
              allowed: false,
              code: ErrorCode.ACTIVITY_CONSENT_REVOKED,
            };
          else if (
            grantedAudience === null ||
            requestedAudience !== grantedAudience
          )
            expected = {
              allowed: false,
              code: ErrorCode.ACTIVITY_AUDIENCE_WIDENED,
            };
          else expected = { allowed: true };
          expect(decision).toEqual(expected);
          if (decision.allowed) allowed += 1;
        }
      }
    }
    // Withheld is the default: only current consent for exactly the granted
    // audience lets a recognition leave the private result.
    expect(allowed).toBe(1);
    // A recorded, correctable result is independent of the recognition answer.
    expect(
      decideResultCorrection({
        isConfiguredCorrector: true,
        sourceVersion: 2,
        currentVersion: 2,
      }),
    ).toEqual({ allowed: true });
  });
});
