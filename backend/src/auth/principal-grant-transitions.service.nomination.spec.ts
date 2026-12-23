import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { transitionHarness } from './principal-capabilities.issue.spec-helper';
import {
  actor,
  adminGrant,
  grant,
  MemoryGrantStore,
  TEACHER,
} from './principal-capabilities.spec-helper';

/** feature-30 FR-025: a nomination is ended by withdrawal, nothing else. */
const FAMILY_OPERATION = 'school.named_approver.quiz.policy';

function setup(adminOperations: string[] = []) {
  const admin = adminGrant();
  admin.operations.push(...adminOperations);
  const nomination = grant({
    principal_id: TEACHER,
    operations: [FAMILY_OPERATION],
  });
  const store = new MemoryGrantStore([admin, nomination]);
  return { store, nomination, service: transitionHarness(store) };
}
const dto = () => ({ intent_id: randomUUID(), expected_version: 1 });
const WITHDRAW_ONLY = {
  response: { code: 'APPROVER_NOMINATION_WITHDRAW_ONLY' },
  status: 409,
};

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('grant transitions aimed at a nomination id (FR-025)', () => {
  it.each(['revoke', 'narrow', 'reinstate'] as const)(
    '%s answers the stable withdraw-only refusal and changes nothing',
    async (action) => {
      const { store, nomination, service } = setup();
      const before = structuredClone(nomination);
      await expect(
        service[action](actor(), nomination.id, {
          ...dto(),
          operations: [FAMILY_OPERATION],
          grantor_authority_stamp: '0'.repeat(64),
        }),
      ).rejects.toMatchObject(WITHDRAW_ONLY);
      expect(store.grants).toContainEqual(before);
      expect(store.events).toHaveLength(0);
    },
  );

  it('still refuses when the actor could delegate the nomination operation', async () => {
    const { store, nomination, service } = setup([FAMILY_OPERATION]);
    await expect(
      service.revoke(actor(), nomination.id, dto()),
    ).rejects.toMatchObject(WITHDRAW_ONLY);
    expect(store.events).toHaveLength(0);
  });

  it('keeps the non-disclosing answer for an actor who cannot see the grant', async () => {
    const { nomination, service } = setup();
    await expect(
      service.revoke(
        actor({ principalId: randomUUID() }),
        nomination.id,
        dto(),
      ),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
  });
});
