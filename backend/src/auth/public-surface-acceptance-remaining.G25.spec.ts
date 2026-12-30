import { InvitationPreviewBodyController } from '../onboarding/invitation-preview-body.controller';
import { InvitationPreviewBodyService } from '../onboarding/invitation-preview-body.service';
import { OnboardingInvitationsController } from '../onboarding/onboarding-invitations.controller';
import { hashInvitationToken } from '../onboarding/invitation-token.helper';
import {
  recordingBoundary,
  refusal,
  throttle,
} from './public-surface-recording.G25.spec-helper';

function lookup(args: unknown) {
  if (!args || typeof args !== 'object' || !('where' in args))
    throw new Error('Missing lookup');
  const where = args.where;
  if (
    !where ||
    typeof where !== 'object' ||
    !('invitation_token' in where) ||
    !('expires_at' in where) ||
    !('status' in where)
  )
    throw new Error('Unbounded invitation lookup');
  const expiry = where.expires_at;
  if (
    !expiry ||
    typeof expiry !== 'object' ||
    !('gt' in expiry) ||
    !(expiry.gt instanceof Date)
  )
    throw new Error('Missing expiry predicate');
  return {
    digest: where.invitation_token,
    after: expiry.gt,
    status: where.status,
  };
}

describe('G2.5 remaining token-bound invitation boundaries', () => {
  const saved = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'g25-synthetic-enc-'.padEnd(28, 'x');
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
  });

  it('preview refuses absent wrong expired and foreign nonmatching capabilities with the same body and zero writes', async () => {
    const token = 'a'.repeat(64);
    for (const presented of ['', 'b'.repeat(64), token, 'c'.repeat(64)]) {
      const outputs: unknown[] = [];
      for (const known of [true, false]) {
        const db = await recordingBoundary((model, operation, args) => {
          expect(`${model}.${operation}`).toBe('user_invitations_v2.findFirst');
          const query = lookup(args);
          expect(query.status).toBe('pending');
          const row = {
            id: 'invite-known',
            invitation_token: hashInvitationToken(token),
            expires_at: new Date('2000-01-01'),
            tenant_id: 'tenant-a',
          };
          return known &&
            query.digest === row.invitation_token &&
            row.expires_at > query.after
            ? row
            : null;
        });
        try {
          outputs.push(
            await new InvitationPreviewBodyController(
              new InvitationPreviewBodyService(db.prisma),
            ).preview({ token: presented }),
          );
          expect(db.calls).toHaveLength(1);
          expect(db.writes).toEqual([]);
        } finally {
          await db.close();
        }
      }
      expect(outputs[0]).toEqual(outputs[1]);
      expect(outputs[0]).toEqual({ valid: false, code: 'INVITATION.INVALID' });
    }
    throttle(
      InvitationPreviewBodyController.prototype.preview,
      'long',
      10,
      60000,
    );
  });

  it('legacy lookup and acceptance refuse without any service dependency', async () => {
    expect(
      Reflect.getMetadata(
        'design:paramtypes',
        OnboardingInvitationsController,
      ) ?? [],
    ).toEqual([]);
    const controller = new OnboardingInvitationsController();
    const expected = await refusal(() => controller.acceptInvitation());
    expect(expected.status).toBe(404);
    for (const token of [
      '',
      'wrong',
      'expired',
      'foreign',
      'known',
      'unknown',
    ]) {
      expect(
        await refusal(() => controller.getInvitationByToken(token)),
      ).toEqual(expected);
    }
    throttle(
      OnboardingInvitationsController.prototype.getInvitationByToken,
      'long',
      10,
      60000,
    );
    throttle(
      OnboardingInvitationsController.prototype.acceptInvitation,
      'long',
      10,
      60000,
    );
  });
});
