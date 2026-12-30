import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { createFinanceFeeStructureSerialized } from '../finance/fee-structure-create.helper';
import { updateFinanceFeeStructureSerialized } from '../finance/fee-structure-update.helper';
import { writeNotificationTemplate } from '../notifications/notification-template-write.helper';
import { createLegacyFeeStructure } from '../financial/financial-fee-structure-ops.helper';
import { assertNoOverlap } from '../finance-collection/fee-policy/finance-fee-item-rules.helper';
import { findDepartmentPage } from '../departments/departments-page.helper';
import { DepartmentsQueryDto } from '../departments/dto/departments-query.dto';

// SEC-043 (INV-SEC-101): same PostgreSQL ILIKE model as exact-identifier.attack.spec.ts: a synthetic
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
    if (key === 'OR') {
      return (condition as Array<Record<string, unknown>>).some((w) =>
        matches(row, w),
      );
    }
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

const FEE_ITEM_TX = 'FEE_ITEM_TX';

describe('SEC-043 literal exact-name lookups cannot conflate wildcard neighbours', () => {
  it.each(['legacy', 'finance'])(
    'SEC-043 %s fee creation preserves a distinct literal underscore name',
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
  it('SEC-043 finance update does not invent a collision with a wildcard neighbour', async () => {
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
  it('SEC-043 notification-template save never overwrites a differently named template', async () => {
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

  it('SEC-043 legacy dedup lookup is tenant-scoped and ignores a wildcard neighbour', async () => {
    const { module, prisma, fees, tx } = await setup();
    try {
      fees.push({
        id: 'other-tenant-fee',
        tenant_id: 'other-tenant',
        organization_id: null,
        academic_year_id: YEAR,
        grade_level_id: null,
        name: 'Term_1',
        category: 'tuition',
        is_active: true,
        deleted_at: null,
      });
      const row = await createLegacyFeeStructure(prisma, TENANT, dto, scope);
      expect(row).toMatchObject({ id: 'new-fee' });
      expect(tx.fee_structures.create).toHaveBeenCalledTimes(1);
    } finally {
      await module.close();
    }
  });
  it('SEC-043 fee-item overlap check treats wildcards literally and still catches an exact case variant', async () => {
    const items = [
      {
        id: 'item-1',
        tenant_id: TENANT,
        organization_id: 'org-1',
        academic_year_id: YEAR,
        cohort_grade_level_id: 'g1',
        status: 'current',
        name: 'Term 1',
        category: 'tuition',
        term_id: null,
        item_key: 'k1',
      },
    ];
    const tx = {
      finance_fee_items: {
        findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
          Promise.resolve(items.find((row) => matches(row, where)) ?? null),
        ),
      },
    };
    const itemScope = {
      tenantId: TENANT,
      organizationId: 'org-1',
      academicYearId: YEAR,
      termId: null,
      cohortGradeLevelId: 'g1',
    };
    const module = await Test.createTestingModule({
      providers: [{ provide: FEE_ITEM_TX, useValue: tx }],
    }).compile();
    const client = module.get<Prisma.TransactionClient>(FEE_ITEM_TX);
    const call = (name: string, tenantId = TENANT) =>
      assertNoOverlap(
        client,
        { ...itemScope, tenantId },
        { name, category: 'tuition' },
      );
    await expect(call('Term_1')).resolves.toBeUndefined();
    await expect(call('T%')).resolves.toBeUndefined();
    await expect(call('TERM 1')).rejects.toThrow();
    await expect(call('TERM 1', 'other-tenant')).resolves.toBeUndefined();
  });
  it('SEC-043 department name filter is an exact lookup inside the granted scope', async () => {
    const rows = [
      { id: 'd1', tenant_id: TENANT, organization_id: 'org-1', name: 'Term 1' },
      { id: 'd2', tenant_id: TENANT, organization_id: 'org-1', name: 'Term_1' },
      {
        id: 'd3',
        tenant_id: 'other',
        organization_id: 'org-1',
        name: 'term_1',
      },
    ];
    const where = (w: Record<string, unknown>) =>
      rows.filter((row) =>
        Object.entries(w).every(([key, cond]) => {
          if (key === 'organization_id') return true;
          if (key === 'head_of_department_id') return true;
          return matches(row, { [key]: cond });
        }),
      );
    const module = await Test.createTestingModule({
      providers: [
        {
          provide: PrismaService,
          useValue: {
            departments: {
              count: jest.fn(
                ({ where: w }: { where: Record<string, unknown> }) =>
                  where(w).length,
              ),
              findMany: jest.fn(
                ({ where: w }: { where: Record<string, unknown> }) =>
                  where(w).map((row) => ({ id: row.id })),
              ),
            },
            $transaction: (ops: unknown[]) => Promise.resolve(ops),
          },
        },
      ],
    }).compile();
    const prisma = module.get(PrismaService);
    const run = async (name: string) =>
      (
        await findDepartmentPage(
          prisma,
          { tenantId: TENANT, organizationIds: ['org-1'] },
          Object.assign(new DepartmentsQueryDto(), { name }),
        )
      ).data.map((row) => ({ id: row.id }));
    expect(await run('term_1')).toEqual([{ id: 'd2' }]);
    expect(await run('TERM 1')).toEqual([{ id: 'd1' }]);
    expect(await run('t%')).toEqual([]);
  });
});
