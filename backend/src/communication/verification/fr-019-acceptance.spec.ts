import { CommOutboxService } from '../outbox/comm-outbox.service';
import { CommOutboxWorkerService } from '../outbox/comm-outbox-worker.service';
import {
  ACTOR,
  ENQUEUE_INTENT,
  LEARNER_A,
  LEARNER_B,
  LINK_A,
  SCHOOL,
  TENANT,
  activeLink,
  buildFake,
} from '../outbox/comm-outbox-fake.spec-helper';
import {
  sanitizeRichContent,
  type RichContentSurface,
} from '../../common/rich-content-allowlist.helper';
import {
  isConflictedActor,
  isDecisionActor,
} from '../moderation/comm-moderation-rules.helper';

/**
 * features/feature-09 FR-019 (BP-COMMS-VERIFICATION-001 / -AC-001): the acceptance
 * suite must catch a forged audience, a partial cohort, a rich-content attack and a
 * moderation conflict under each admitted locale and channel. Covered here: forged
 * audience and partial cohort (SMS outbox, per locale), the rich-content attack across
 * every channel surface (in_app, sms, email) x locale, and the moderation conflict
 * (pure helpers plus the real CommModerationService refusal in
 * comm-moderation-restrict-restore.spec.ts FR-010/FR-011, MODERATION_ACTOR_CONFLICTED).
 * Covered ONLY by the older fr-019-*.spec.ts files beside this one: custody, callback
 * replay, file and false-alert mutations, and the forged-audience attack on the email
 * and in_app channels.
 */

const grants = { isGranted: async () => true };
const LOCALES: Array<[string, string]> = [
  ['en', 'Meeting at 9 tomorrow'],
  ['sw', 'Mkutano saa tatu kesho'],
  ['ar', 'اجتماع غدا الساعة التاسعة'],
  ['am', 'ነገ ሦስት ሰዓት ስብሰባ'],
];
const request = (body: string, extra: Record<string, unknown> = {}) => ({
  intent_id: ENQUEUE_INTENT,
  organization_id: SCHOOL,
  purpose: 'guardian_messaging' as const,
  body,
  learner_refs: [LEARNER_A, LEARNER_B],
  ...extra,
});

describe('feature-09 FR-019 acceptance mutations', () => {
  it.each(LOCALES)(
    'BP-COMMS-VERIFICATION-AC-001 FR-019: forged audience and partial cohort are contained for the SMS channel in locale %s',
    async (_locale, body) => {
      const fake = buildFake({
        links: [activeLink(LINK_A, LEARNER_A, 'forged-not-used')],
      });
      fake.links[0].person_ref = fake.guardians[0].id;
      const outbox = new CommOutboxService(fake.prisma as never, grants);
      const queued = await outbox.enqueue(
        TENANT,
        ACTOR,
        request(body, { recipients: ['+255700009999'] }) as never,
      );
      // Forged audience: the caller-supplied number is ignored; the learner with no
      // relationship (partial cohort) is skipped, never invented.
      expect(queued.queued).toBe(1);
      expect(JSON.stringify(fake.outbox)).not.toContain('+255700009999');
      // A replay under the same intent with a changed (narrower) audience is refused.
      await expect(
        outbox.enqueue(
          TENANT,
          ACTOR,
          request(body, { learner_refs: [LEARNER_A] }) as never,
        ),
      ).rejects.toThrow('COMM_OUTBOX_INTENT_REUSED');

      // Cohort member revoked midway: nothing is sent to them.
      fake.links[0].state = 'revoked';
      const send = jest.fn(async () => ({
        accepted: true,
        providerReference: 'p',
      }));
      const result = await new CommOutboxWorkerService(fake.prisma as never, {
        current: () => ({ provider: 'sandbox', send }),
      }).drain();
      expect(result).toMatchObject({ suppressed: 1, accepted: 0 });
      expect(send).not.toHaveBeenCalled();
    },
  );

  const SURFACES: RichContentSurface[] = ['in_app', 'sms', 'email'];
  const MATRIX = SURFACES.flatMap((surface) =>
    LOCALES.map(([locale, body]) => [surface, locale, body] as const),
  );
  it.each(MATRIX)(
    'BP-COMMS-VERIFICATION-AC-001 FR-019: a rich-content attack on the %s channel hidden in locale %s text is neutralised without damaging the text',
    (surface, _locale, body) => {
      const out = sanitizeRichContent(
        `<img src=x onerror=alert(1)>${body}<script>steal()</script>`,
        surface,
      );
      expect(out).toContain(body);
      expect(out).not.toMatch(/<\s*(script|img)\b/i);
      expect(out).not.toMatch(/onerror/i);
      expect(out).not.toContain('steal()');
    },
  );

  it('BP-COMMS-VERIFICATION-AC-001 FR-019: a moderation conflict is detected for the reporter, the author and the deciding actor', () => {
    const parties = { reporterId: 'rep', senderId: 'auth' };
    expect(isConflictedActor('rep', parties)).toBe(true);
    expect(isConflictedActor('auth', parties)).toBe(true);
    expect(isConflictedActor('other', parties)).toBe(false);
    const steps = [{ kind: 'DECISION', actor_id: 'dec' }];
    expect(isDecisionActor('dec', steps)).toBe(true);
    expect(isDecisionActor('rev', steps)).toBe(false);
  });
});
