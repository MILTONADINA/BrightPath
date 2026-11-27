import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createProviderOperationFakePrisma } from './provider-operation-fake-prisma';

/**
 * The fake stands in for the provider-operation tables in every feature-75
 * suite, and its uniqueness is what makes intent replay, token reuse and
 * reservation tests meaningful. The product contract it mirrors is the
 * checked-in Prisma schema: every unique key declared there for a table the
 * fake models must also be enforced by the fake, or a replay the database
 * would refuse passes in the unit suites.
 */
const SCHEMA = readFileSync(
  join(__dirname, '../../../prisma/schema.prisma'),
  'utf8',
);

/** Unique column tuples a model declares (`@@unique([...])` and field `@unique`). */
function schemaUniques(model: string): string[][] {
  const block = SCHEMA.match(
    new RegExp(`^model ${model} \\{([\\s\\S]*?)^\\}`, 'm'),
  );
  if (!block) throw new Error(`model ${model} is not in prisma/schema.prisma`);
  const tuples = [...block[1].matchAll(/@@unique\(\[([^\]]+)\]/g)].map((m) =>
    m[1].split(',').map((c) => c.trim()),
  );
  for (const line of block[1].split('\n')) {
    const field = line.match(/^\s*(\w+)\s+\S+.*\s@unique\b/);
    if (field) tuples.push([field[1]]);
  }
  // A tuple containing the primary key is unique by construction; the fake
  // generates a fresh id per row, so it holds there too.
  return tuples.filter((cols) => !cols.includes('id'));
}

const FAKE_TABLES = Object.entries(createProviderOperationFakePrisma())
  .filter(([, v]) => v && typeof v === 'object' && 'rows' in v)
  .map(([k]) => k);

type CreatableTable = {
  create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
};

function tableOf(db: object, name: string): CreatableTable {
  const table: unknown = Reflect.get(db, name);
  const create: unknown =
    typeof table === 'object' && table !== null
      ? Reflect.get(table, 'create')
      : undefined;
  if (typeof create !== 'function')
    throw new Error(`fake has no table ${name}`);
  return {
    create: (args) =>
      Promise.resolve<unknown>(Reflect.apply(create, table, [args])),
  };
}

describe('provider operation fake prisma mirrors the schema unique keys', () => {
  it('models only tables the schema declares', () => {
    expect(FAKE_TABLES.length).toBeGreaterThan(0);
    for (const table of FAKE_TABLES)
      expect(() => schemaUniques(table)).not.toThrow();
  });

  const cases = FAKE_TABLES.flatMap((table) =>
    schemaUniques(table).map((cols) => [table, cols.join(', '), cols] as const),
  );

  it('finds the keys the feature-75 suites depend on', () => {
    expect(cases.map(([t, c]) => `${t}(${c})`)).toEqual(
      expect.arrayContaining([
        'operation_intents(tenant_id, intent_id)',
        'payment_methods_tokens(provider, provider_token_digest)',
      ]),
    );
  });

  it.each(cases)('%s enforces unique (%s)', async (table, _label, cols) => {
    const fake = tableOf(createProviderOperationFakePrisma(), table);
    const data = Object.fromEntries(cols.map((c) => [c, `${c}-1`]));
    await fake.create({ data });
    await expect(fake.create({ data: { ...data } })).rejects.toMatchObject({
      code: 'P2002',
    });
    for (const c of cols) {
      await expect(
        fake.create({ data: { ...data, [c]: `${c}-other` } }),
      ).resolves.toBeDefined();
    }
  });
});

describe('provider operation fake prisma coverage gaps', () => {
  it('matches every row without a where clause and ignores undefined conditions', async () => {
    const db = createProviderOperationFakePrisma();
    await db.audit_logs.create({ data: { a: 1 } });
    await db.audit_logs.create({ data: { a: 2 } });
    expect(await db.audit_logs.findMany()).toHaveLength(2);
    expect(
      await db.audit_logs.findMany({ where: { a: undefined } }),
    ).toHaveLength(2);
    expect(await db.audit_logs.findFirst({ where: undefined })).toMatchObject({
      a: 1,
    });
  });

  it('rejects a duplicate (tenant_id, intent_id) with the Prisma unique-violation code', async () => {
    const db = createProviderOperationFakePrisma();
    await db.operation_intents.create({
      data: { tenant_id: 't1', intent_id: 'i1' },
    });
    await expect(
      db.operation_intents.create({
        data: { tenant_id: 't1', intent_id: 'i1' },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
    await db.operation_intents.create({
      data: { tenant_id: 't2', intent_id: 'i1' },
    });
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
