/**
 * Feature 09 FR-023, journey J064: the authority of a dispatch is read again in the
 * writing transaction, and a refusal raised before the first write says so.
 */
import type { Prisma } from '@prisma/client';
import { carryRequest } from '../../auth/role-grants/session-second-factor';
import {
  grantWorld,
  PERSON,
  SCHOOL as GRANT_SCHOOL,
  TENANT as GRANT_TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { acceptDispatchTx } from './comm-dispatch-accept.helper';
import type { CommCapabilityGrantSource } from './comm-capability-grants';
import {
  referenceFixture,
  REQUEST,
} from './comm-dispatch-reference.spec-helper';
import { ACTOR, TENANT } from './comm-outbox-fake.spec-helper';
import { StoredCommCapabilityGrants } from './comm-stored-grants';

const stepUp = () =>
  new DomainException(ErrorCode.SECURITY_STEP_UP_REQUIRED, 'factor');

const inRequest = <T>(work: () => Promise<T>): Promise<T> =>
  new Promise((resolve, reject) =>
    carryRequest({}, null, () => void work().then(resolve, reject)),
  );

async function dispatch(grants: CommCapabilityGrantSource) {
  const fake = await referenceFixture();
  const answer = inRequest(() =>
    acceptDispatchTx(fake.db, {
      tenantId: TENANT,
      actorId: ACTOR,
      dto: REQUEST,
      grants,
      now: new Date(),
    }),
  );
  return { fake, answer };
}

describe('J064 dispatch authority in the writing transaction', () => {
  it('writes nothing when the grant ended before the intent lock was taken', async () => {
    const { fake, answer } = await dispatch({
      isGranted: async (_request, within) => within === undefined,
    });
    await expect(answer).rejects.toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      provenNoEffect: true,
    });
    expect(fake.messages).toEqual([]);
    expect(fake.outbox).toEqual([]);
  });

  it.each([
    ['before the lock', false],
    ['after the lock', true],
  ])('asks for the second factor, not a refusal, %s', async (_n, locked) => {
    const { fake, answer } = await dispatch({
      isGranted: async (_request, within) => {
        if ((within !== undefined) === locked) throw stepUp();
        return true;
      },
    });
    await expect(answer).rejects.toMatchObject({
      code: ErrorCode.SECURITY_STEP_UP_REQUIRED,
      provenNoEffect: true,
    });
    expect(fake.outbox).toEqual([]);
  });

  it('marks a refusal before the first write as without effect', async () => {
    const { answer } = await dispatch({ isGranted: async () => false });
    await expect(answer).rejects.toMatchObject({ provenNoEffect: true });
  });

  it('reads the second factor again on the transaction client', async () => {
    const world = grantWorld();
    world.named('communication.dispatch');
    const factor = {
      factor_id: 'f',
      elevated_at: new Date(),
      principal_epoch: 1,
    };
    const withFactor = (rows: unknown[]) =>
      ({ ...world.db, $queryRaw: async () => rows }) as never;
    const source = new StoredCommCapabilityGrants(world.db as never);
    const ask = (within: Prisma.TransactionClient) =>
      source.isGranted(
        {
          tenantId: GRANT_TENANT,
          organizationId: GRANT_SCHOOL,
          actorId: PERSON,
          capability: 'communication.dispatch',
          sessionId: 's-1',
        },
        within,
      );
    await expect(ask(withFactor([factor]))).resolves.toBe(true);
    await expect(ask(withFactor([]))).rejects.toMatchObject({
      code: ErrorCode.SECURITY_STEP_UP_REQUIRED,
    });
  });
});
