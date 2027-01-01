/**
 * features/feature-09 FR-024: after the reservation lock the live grant is read
 * again in the writing transaction, before anything is queued.
 */
import {
  grantWorld,
  PERSON,
  SCHOOL,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { assertSendGrantStillHeld } from './report-card-email-authz.helper';
import { reserveReportCardEmail } from './report-card-email-reservation.helper';

describe('FR-024 report-card send grant after the lock', () => {
  it('queues nothing when the grant was revoked while waiting', async () => {
    const w = grantWorld({ report_card_email_log: [] });
    const held = w.named('communication.message.send');
    const prisma = w.db as never;
    w.revoke(held);
    await expect(
      reserveReportCardEmail(
        prisma,
        {
          tenantId: TENANT,
          studentId: 's',
          termId: 't',
          recipientEmail: 'guardian@example.org',
          recipientName: 'Guardian',
          sentBy: PERSON,
        },
        (tx) =>
          assertSendGrantStillHeld(tx, TENANT, PERSON, {
            schoolId: SCHOOL,
            byNamedGrant: true,
            sessionId: null,
          }),
      ),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(w.rows('report_card_email_log')).toEqual([]);
  });

  it('queues nothing when the factor ran out, and releases the key', async () => {
    const w = grantWorld({ report_card_email_log: [] });
    w.named('communication.message.send', { mfa_condition: 'REQUIRED' });
    await expect(
      reserveReportCardEmail(
        w.db as never,
        {
          tenantId: TENANT,
          studentId: 's',
          termId: 't',
          recipientEmail: 'guardian@example.org',
          recipientName: 'Guardian',
          sentBy: PERSON,
        },
        (tx) =>
          assertSendGrantStillHeld(tx, TENANT, PERSON, {
            schoolId: SCHOOL,
            byNamedGrant: true,
            sessionId: 'session-1',
          }),
      ),
    ).rejects.toMatchObject({ provenNoEffect: true });
    expect(w.rows('report_card_email_log')).toEqual([]);
  });
});
