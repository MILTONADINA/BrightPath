/** J176-a (features/feature-48 "Event feedback grant routes"). */
import type { RoleScopedRequest } from '../auth/roles.guard';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { AlumniEventFeedbackGrantController } from './alumni-event-feedback-grant.controller';
import { REFUSED_ALUMNI_POLICY_PORTS } from './governed-policies/governed-policy.ports';
import type { PolicyAuditWriter } from './governed-policies/governed-policy-audit';

const SCHOOL = '22222222-2222-4222-8222-222222222222';
const impersonated = {
  user: {
    sub: '33333333-3333-4333-8333-333333333333',
    tenant_id: '11111111-1111-4111-8111-111111111111',
    actorSub: '44444444-4444-4444-8444-444444444444',
  },
} as unknown as RoleScopedRequest;

const controller = () =>
  new AlumniEventFeedbackGrantController(
    prismaClientDouble({}),
    {} as unknown as PolicyAuditWriter,
    REFUSED_ALUMNI_POLICY_PORTS,
  );

const refused = { response: { code: 'ALUMNI.CAPABILITY.MISSING' } };

// Wrapped: a synchronous refusal and a rejected lookup are both rejections.
const attempt = async (run: () => unknown) => run();

it('J176-a refuses an impersonated read before any lookup', async () => {
  await expect(
    attempt(() =>
      controller().current(impersonated, 'event', {
        organization_id: SCHOOL,
        participant_id: 'participant',
      }),
    ),
  ).rejects.toMatchObject(refused);
});

it('J176-a refuses an impersonated write before any lookup', async () => {
  await expect(
    attempt(() =>
      controller().choose(impersonated, 'event', {
        organization_id: SCHOOL,
        participant_id: 'participant',
      } as never),
    ),
  ).rejects.toMatchObject(refused);
});
