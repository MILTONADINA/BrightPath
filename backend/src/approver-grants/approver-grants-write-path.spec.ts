import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NamedApproverService } from './named-approver.service';
import {
  FAMILY,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** feature-30 FR-033: a module that writes on the answer asks in its own
 * transaction, or gets no answer.
 */
const checker = (w: ReturnType<typeof world>) =>
  new NamedApproverService(w.prisma, { user: { tenant_id: TENANT } });
const ask = (
  w: ReturnType<typeof world>,
  tx: Prisma.TransactionClient,
  over: { tenantId?: string; personId?: string } = {},
) =>
  checker(w).requireNamedApproverInTransaction(
    tx,
    over.tenantId ?? TENANT,
    SCHOOL,
    FAMILY,
    over.personId ?? PERSON,
  );

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('the write-path approval check (FR-033)', () => {
  it('locks the school, then reads the database clock, then admits', async () => {
    const w = world();
    w.nominated();
    await expect(ask(w, w.tx)).resolves.toBeUndefined();
    expect(w.db.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      w.db.$queryRaw.mock.invocationCallOrder[0],
    );
  });

  it.each([
    ['no transaction', undefined],
    ['a root database client', { $connect: () => undefined }],
  ])('refuses a call with %s, before any read', async (_label, client) => {
    const w = world();
    w.nominated();
    const tx = client && Object.assign(client, w.db);
    await expect(
      Reflect.apply(checker(w).requireNamedApproverInTransaction, checker(w), [
        tx,
        TENANT,
        SCHOOL,
        FAMILY,
        PERSON,
      ]),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_TRANSACTION_INVALID' },
    });
    expect(w.db.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a tenant other than the one the caller authenticated to', async () => {
    const w = world();
    w.nominated();
    await expect(ask(w, w.tx, { tenantId: FOREIGN })).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED' },
    });
    expect(w.db.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('sees a withdrawal committed before the write', async () => {
    const w = world();
    const grant = w.nominated();
    await ask(w, w.tx);
    w.db.access_grant_revocations.rows.push({
      id: 'withdrawal-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: grant.id,
    });
    await expect(ask(w, w.tx)).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED_YET' },
    });
  });

  it('refuses a person who was not named', async () => {
    const w = world();
    w.nominated();
    await expect(ask(w, w.tx, { personId: OTHER })).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED' },
    });
  });
});
