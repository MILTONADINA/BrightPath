import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsGovernanceStore } from './lms-governance-store.service';
import { actor, fixture } from './lms-governance.spec-helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

async function storeFixture() {
  const f = fixture('lms_external_resource_registry');
  // The stored row has a count; its values live in the entry table.
  const { values: _values, ...columns } = f.row;
  const stored = { ...columns, entry_count: 0 };
  const read = { ...columns, values: { entries: [] } };
  const tx = {
    lms_governance_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue(stored),
    },
  };
  const prisma = {
    lms_governance_versions: { findFirst: jest.fn().mockResolvedValue(stored) },
    $transaction: jest.fn(
      async (work: (value: typeof tx) => Promise<unknown>) => work(tx),
    ),
  };
  const module = await Test.createTestingModule({
    providers: [
      LmsGovernanceStore,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const store = module.get(LmsGovernanceStore);
  const data = { ...f.row, values: {} };
  const revalidate = jest.fn(() => Promise.resolve());
  return { ...f, tx, prisma, module, store, data, stored, read, revalidate };
}

beforeEach(() => jest.mocked(writeAuditWithFact).mockReset());
it('reads latest and intent with both tenant and school predicates', async () => {
  const f = await storeFixture();
  await expect(f.store.current(actor, f.command.family)).resolves.toEqual(
    f.read,
  );
  expect(f.prisma.lms_governance_versions.findFirst).toHaveBeenLastCalledWith({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      family: f.command.family,
    },
    orderBy: { version_no: 'desc' },
  });
  await expect(f.store.findIntent(actor, 'intent-1')).resolves.toEqual(f.read);
  expect(f.prisma.lms_governance_versions.findFirst).toHaveBeenLastCalledWith({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      intent_id: 'intent-1',
    },
  });
  await f.module.close();
});
it.each([null, { version_no: 1 }])(
  'appends a new version and audit in the same transaction',
  async (prior) => {
    const f = await storeFixture();
    f.tx.lms_governance_versions.findFirst.mockResolvedValue(prior);
    const command = { ...f.command, baseVersion: prior?.version_no ?? 0 };
    await expect(
      f.store.append(actor, command, f.data, f.revalidate),
    ).resolves.toEqual(f.read);
    expect(f.revalidate).toHaveBeenCalledWith(f.tx);
    const { values: _values, ...columns } = f.data;
    expect(f.tx.lms_governance_versions.create).toHaveBeenCalledWith({
      data: { ...columns, entry_count: 0 },
    });
    expect(writeAuditWithFact).toHaveBeenCalledWith(f.tx, {
      data: expect.objectContaining({
        tenant_id: actor.tenantId,
        school_id: actor.schoolId,
        user_id: actor.personId,
        resource_id: f.row.id,
      }),
    });
    await f.module.close();
  },
);
it('rejects a stale base inside the transaction before inserting', async () => {
  const f = await storeFixture();
  f.tx.lms_governance_versions.findFirst.mockResolvedValue({ version_no: 2 });
  await expect(
    f.store.append(actor, f.command, f.data, f.revalidate),
  ).rejects.toMatchObject({
    response: { code: 'GOVERNANCE_BASE_VERSION_STALE' },
  });
  expect(f.tx.lms_governance_versions.create).not.toHaveBeenCalled();
  await f.module.close();
});
it('propagates audit failure out of the transaction', async () => {
  const f = await storeFixture();
  jest
    .mocked(writeAuditWithFact)
    .mockRejectedValue(new Error('audit-unavailable'));
  await expect(
    f.store.append(actor, f.command, f.data, f.revalidate),
  ).rejects.toThrow('audit-unavailable');
  await f.module.close();
});
it.each([
  new Error('disconnected'),
  new Prisma.PrismaClientKnownRequestError('write failed', {
    code: 'P2034',
    clientVersion: 'test',
  }),
])('does not turn a non-unique storage error into replay', async (error) => {
  const f = await storeFixture();
  f.tx.lms_governance_versions.create.mockRejectedValue(error);
  await expect(
    f.store.append(actor, f.command, f.data, f.revalidate),
  ).rejects.toBe(error);
  await f.module.close();
});
it.each(['replay', 'conflict', 'stale'])(
  'resolves unique-key races as %s',
  async (result) => {
    const f = await storeFixture();
    f.tx.lms_governance_versions.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    f.prisma.lms_governance_versions.findFirst.mockResolvedValue(
      result === 'stale'
        ? null
        : result === 'conflict'
          ? { ...f.stored, reason: 'different' }
          : f.stored,
    );
    if (result === 'replay')
      await expect(
        f.store.append(actor, f.command, f.data, f.revalidate),
      ).resolves.toEqual(f.read);
    else
      await expect(
        f.store.append(actor, f.command, f.data, f.revalidate),
      ).rejects.toMatchObject({
        response: {
          code:
            result === 'stale'
              ? 'GOVERNANCE_BASE_VERSION_STALE'
              : 'GOVERNANCE_INTENT_CONFLICT',
        },
      });
    await f.module.close();
  },
);
