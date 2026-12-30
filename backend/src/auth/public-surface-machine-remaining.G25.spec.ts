import { AuditService } from '../audit/audit.service';
import { LmsVideoWebhookController } from '../integrations/lms-video-webhook.controller';
import { LmsVideoWebhookService } from '../integrations/lms-video-webhook.service';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  sandboxCallbackMac,
  type LmsVideoCallbackAccount,
} from '../integrations/lms-video-webhook.helper';
import {
  recordingBoundary,
  refusal,
  throttle,
  type RecordedCall,
} from './public-surface-recording.G25.spec-helper';

describe('G2.5 machine callback refusal boundaries', () => {
  const raw = Buffer.from('{}');
  const account: LmsVideoCallbackAccount = {
    accountRef: 'acct_known_0001',
    tenantId: 'tenant-a',
    organizationId: 'school-a',
    enabled: true,
    secrets: { current: 'g25-synthetic-account-secret', previous: null },
  };
  it.each(['anonymous', 'wrong', 'expired', 'foreign'])(
    'video %s credential: identical known/unknown refusal; the only effect is the specified rejection audit fact',
    async (credential) => {
      const results: unknown[] = [];
      const writes: Record<'known' | 'unknown', RecordedCall[]> = {
        known: [],
        unknown: [],
      };
      for (const known of [true, false]) {
        const db = await recordingBoundary();
        try {
          const controller = new LmsVideoWebhookController(
            new LmsVideoWebhookService(
              db.prisma,
              new AuditService(db.prisma),
              {
                resolve: async (ref) =>
                  known && ref === account.accountRef ? account : null,
              },
              { isCurrentParticipant: async () => false },
            ),
          );
          const ts =
            Math.floor(Date.now() / 1000) -
            (credential === 'expired' ? 601 : 0);
          const secret =
            credential === 'expired'
              ? 'g25-synthetic-account-secret'
              : 'g25-foreign-secret';
          const headers =
            credential === 'anonymous'
              ? {}
              : {
                  [SANDBOX_SIGNATURE_HEADER]: sandboxCallbackMac(
                    secret,
                    raw,
                    ts,
                  ),
                  [SANDBOX_TIMESTAMP_HEADER]: String(ts),
                };
          const result = await refusal(() =>
            controller.receive(account.accountRef, { headers, body: raw }),
          );
          expect(result.status).toBe(401);
          results.push(result);
          writes[known ? 'known' : 'unknown'].push(...db.writes);
        } finally {
          await db.close();
        }
      }
      expect(results[0]).toEqual(results[1]);
      // An unknown account writes nothing. A known account writes exactly one row:
      // the rejection audit fact feature 72 requires ("Audit events: ... callback
      // accepted/rejected"), scoped by the SERVER from the resolved provider account
      // (never from the caller) and carrying no business effect. CTO ruling
      // G25-MACHINE-001: a specified, server-scoped, append-only denial audit fact
      // is not a tenant business effect under G2.5; any other write still fails.
      expect(writes.unknown).toEqual([]);
      expect(writes.known.map((w) => `${w.model}.${w.operation}`)).toEqual([
        'audit_logs.create',
      ]);
      expect(writes.known[0].args).toMatchObject({
        data: {
          tenant_id: account.tenantId,
          school_id: account.organizationId,
          resource_type: 'LmsVideoCallback',
          changes: expect.objectContaining({ outcome: 'rejected' }),
        },
      });
    },
  );

  it('video callback throttle metadata retains all three ceilings', () => {
    const handler = LmsVideoWebhookController.prototype.receive;
    throttle(handler, 'short', 5, 1000);
    throttle(handler, 'medium', 30, 10000);
    throttle(handler, 'long', 120, 60000);
  });
});
