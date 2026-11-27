import { createProviderOperationFakePrisma } from './provider-operation-fake-prisma';

describe('provider operation fake prisma coverage gaps', () => {
  it('matches every row without a where clause and ignores undefined conditions', async () => {
    const db = createProviderOperationFakePrisma();
    await db.audit_logs.create({ data: { a: 1 } });
    await db.audit_logs.create({ data: { a: 2 } });
    expect(await db.audit_logs.findMany()).toHaveLength(2);
    expect(await db.audit_logs.findMany({ where: { a: undefined } })).toHaveLength(2);
    expect(await db.audit_logs.findFirst({ where: undefined })).toMatchObject({ a: 1 });
  });

  it('rejects a duplicate (tenant_id, intent_id) with the Prisma unique-violation code', async () => {
    const db = createProviderOperationFakePrisma();
    await db.operation_intents.create({ data: { tenant_id: 't1', intent_id: 'i1' } });
    await expect(db.operation_intents.create({ data: { tenant_id: 't1', intent_id: 'i1' } })).rejects.toMatchObject({
      code: 'P2002',
    });
    await db.operation_intents.create({ data: { tenant_id: 't2', intent_id: 'i1' } });
    expect(db.allRows()).toHaveLength(2);
  });

  it('rolls every table back when a transaction throws', async () => {
    const db = createProviderOperationFakePrisma();
    await db.audit_logs.create({ data: { keep: true } });
    await expect(
      db.$transaction(async (tx) => {
        await (tx as typeof db).audit_logs.create({ data: { lost: true } });
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');
    expect(db.audit_logs.rows).toHaveLength(1);
    expect(db.audit_logs.rows[0]).toMatchObject({ keep: true });
  });
});
