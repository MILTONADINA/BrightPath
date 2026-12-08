import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { createFinanceFeeStructureSerialized } from '../finance/fee-structure-create.helper';
import { updateFinanceFeeStructureSerialized } from '../finance/fee-structure-update.helper';
import { writeNotificationTemplate } from '../notifications/notification-template-write.helper';
import { createLegacyFeeStructure } from './financial-fee-structure-ops.helper';

// Same PostgreSQL ILIKE model as exact-identifier.attack.spec.ts: a synthetic
// delegate evaluates the REAL where clause, not a preselected lookup result.
// This is a unit reproduction, not a real PostgreSQL/Prisma integration run.
function ilike(pattern: string, value: string): boolean {
  let source = '';
  for (let i = 0; i < pattern.length; i += 1) {
    const char = pattern[i];
    if (char === '\\' && i + 1 < pattern.length) {
      source += pattern[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    } else if (char === '%') source += '[\\s\\S]*';
    else if (char === '_') source += '[\\s\\S]';
    else source += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${source}$`, 'i').test(value);
}
function matches(
  row: Record<string, unknown>,
  where: Record<string, unknown>,
): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (condition && typeof condition === 'object') {
      if ('equals' in condition && typeof condition.equals === 'string') {
        return 'mode' in condition && condition.mode === 'insensitive'
          ? ilike(condition.equals, String(row[key]))
          : row[key] === condition.equals;
      }
      if ('not' in condition) return row[key] !== condition.not;
      throw new Error(`Unmodelled query filter: ${key}`);
    }
    return row[key] === condition;
  });
}
const TENANT = 'u4-tenant';
const YEAR = 'u4-year';
const scope = { tenantWide: true, organizationIds: [] };
const dto = {
  name: 'Term_1',
  category: 'tuition',
  amount: '100',
  billing_frequency: 'termly',
  academic_year_id: YEAR,
};

async function setup() {
  const fees: Array<Record<string, unknown>> = [
    {
      id: 'existing-fee',
      tenant_id: TENANT,
      organization_id: null,
      academic_year_id: YEAR,
      grade_level_id: null,
      name: 'Term 1',
      category: 'tuition',
      amount: '100',
      billing_frequency: 'termly',
      fee_type: null,
      is_mandatory: true,
      is_active: true,
      deleted_at: null,
    },
    {
      id: 'edit-fee',
      tenant_id: TENANT,
      organization_id: null,
      academic_year_id: YEAR,
      grade_level_id: null,
      name: 'Other fee',
      category: 'tuition',
      amount: '100',
      billing_frequency: 'termly',
      is_mandatory: true,
      is_active: true,
      deleted_at: null,
    },
  ];
  const templates: Array<Record<string, unknown>> = [
    {
      id: 'existing-template',
      tenant_id: TENANT,
      category: 'notification',
      name: 'Term 1',
      subject: 'Original',
      body: 'Original body',
    },
  ];
  const find = (
    rows: Array<Record<string, unknown>>,
    where: Record<string, unknown>,
  ) => rows.find((row) => matches(row, where)) ?? null;
  const feeTable = {
    findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(find(fees, where)),
    ),
    create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
      const row = { id: 'new-fee', ...data };
      fees.push(row);
      return Promise.resolve(row);
    }),
    update: jest.fn(
      ({ where, data }: { where: Record<string, unknown>; data: object }) => {
        const row = find(fees, where);
        if (!row) throw new Error('Missing fee');
        Object.assign(row, data);
        return Promise.resolve(row);
      },
    ),
  };
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    fee_structures: feeTable,
    academic_years: { findFirst: jest.fn().mockResolvedValue({ id: YEAR }) },
    invoice_items: { findFirst: jest.fn().mockResolvedValue(null) },
    fee_policy_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'u4-audit' }) },
    message_templates: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(find(templates, where)),
      ),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const row = { id: 'new-template', ...data };
        templates.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(
        ({ where, data }: { where: Record<string, unknown>; data: object }) => {
          const rows = templates.filter((row) => matches(row, where));
          rows.forEach((row) => Object.assign(row, data));
          return Promise.resolve({ count: rows.length });
        },
      ),
    },
  };
  const module = await Test.createTestingModule({
    providers: [
      {
        provide: PrismaService,
        useValue: {
          ...tx,
          $transaction: (work: (client: typeof tx) => unknown) => work(tx),
        },
      },
    ],
  }).compile();
  return { module, prisma: module.get(PrismaService), fees, templates, tx };
}

describe('U4 literal exact-name writes cannot conflate wildcard neighbours', () => {
  it.each(['legacy', 'finance'])(
    'U4 %s fee creation preserves a distinct literal underscore name',
    async (api) => {
      const { module, prisma, tx } = await setup();
      try {
        const row =
          api === 'legacy'
            ? await createLegacyFeeStructure(prisma, TENANT, dto, scope)
            : await createFinanceFeeStructureSerialized(
                prisma,
                TENANT,
                dto,
                scope,
              );
        expect(row).toMatchObject({ id: 'new-fee', name: 'Term_1' });
        expect(tx.fee_structures.create).toHaveBeenCalledTimes(1);
      } finally {
        await module.close();
      }
    },
  );
  it('U4 finance update does not invent a collision with a wildcard neighbour', async () => {
    const { module, prisma } = await setup();
    try {
      await expect(
        updateFinanceFeeStructureSerialized(
          prisma,
          TENANT,
          'edit-fee',
          { name: 'Term_1' },
          scope,
        ),
      ).resolves.toMatchObject({
        id: 'edit-fee',
        name: 'Term_1',
      });
    } finally {
      await module.close();
    }
  });
  it('U4 notification-template save never overwrites a differently named template', async () => {
    const { module, prisma, templates } = await setup();
    try {
      const row = await writeNotificationTemplate(prisma, TENANT, {
        name: 'Term_1',
        subject: 'New',
        body: 'New body',
        channel: 'email',
      });
      expect(row).toMatchObject({ id: 'new-template', name: 'Term_1' });
      expect(templates[0]).toMatchObject({ body: 'Original body' });
    } finally {
      await module.close();
    }
  });
  it('control: literal case-insensitive retries reuse only the intended row', async () => {
    const { module, prisma, tx } = await setup();
    try {
      const exact = { ...dto, name: 'term 1' };
      await expect(
        createLegacyFeeStructure(prisma, TENANT, exact, scope),
      ).resolves.toMatchObject({ id: 'existing-fee' });
      await expect(
        createFinanceFeeStructureSerialized(prisma, TENANT, exact, scope),
      ).resolves.toMatchObject({ id: 'existing-fee' });
      expect(tx.fee_structures.create).not.toHaveBeenCalled();
      await expect(
        writeNotificationTemplate(prisma, TENANT, {
          name: 'TERM 1',
          subject: 'Updated',
          body: 'Updated body',
          channel: 'email',
        }),
      ).resolves.toMatchObject({
        id: 'existing-template',
        body: 'Updated body',
      });
    } finally {
      await module.close();
    }
  });
});
