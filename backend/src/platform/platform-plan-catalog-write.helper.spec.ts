import { PrismaService } from '../prisma/prisma.service';
import { upsertPlatformPlanAggregate } from './platform-plan-catalog-write.helper';

describe('upsertPlatformPlanAggregate', () => {
  let tx: any;
  let prisma: PrismaService;
  let transaction: jest.Mock;

  beforeEach(() => {
    tx = {
      plan_catalog: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      plan_definitions: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    transaction = jest.fn((operation) => operation(tx));
    prisma = { $transaction: transaction } as unknown as PrismaService;
  });

  it('creates both sides of the plan aggregate in one transaction', async () => {
    tx.plan_catalog.create.mockResolvedValue({ id: 'catalog-1' });
    tx.plan_definitions.create.mockResolvedValue({ id: 'definition-1' });

    const id = await upsertPlatformPlanAggregate(prisma, {
      name: 'Growth',
      tier: 'growth',
      monthly_price: '29.99',
      yearly_price: '299.90',
    });

    expect(id).toBe('catalog-1');
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(tx.plan_catalog.create).toHaveBeenCalledWith({
      data: {
        name: 'growth',
        display_name: 'Growth',
        monthly_price_cents: 2999,
        features: {},
      },
      select: { id: true },
    });
    expect(tx.plan_definitions.create).toHaveBeenCalledWith({
      data: {
        name: 'Growth',
        tier: 'growth',
        monthly_price: '29.99',
        yearly_price: '299.90',
      },
    });
  });

  it('persists declared grants in the authoritative catalog and projection', async () => {
    tx.plan_catalog.create.mockResolvedValue({ id: 'catalog-1' });

    await upsertPlatformPlanAggregate(prisma, {
      name: 'AI Growth',
      tier: 'ai-growth',
      features: { ai_messages: 250, ai_homework: true },
    });

    expect(tx.plan_catalog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          features: { ai_messages: 250, ai_homework: true },
        }),
      }),
    );
    expect(tx.plan_definitions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          features: { ai_messages: 250, ai_homework: true },
        }),
      }),
    );
  });

  it('defaults both persisted prices to zero on a minimal create', async () => {
    tx.plan_catalog.create.mockResolvedValue({ id: 'catalog-1' });

    await upsertPlatformPlanAggregate(prisma, {
      name: 'Free',
      tier: 'free',
    });

    expect(tx.plan_catalog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ monthly_price_cents: 0 }),
      }),
    );
    expect(tx.plan_definitions.create).toHaveBeenCalledWith({
      data: {
        name: 'Free',
        tier: 'free',
        monthly_price: '0',
        yearly_price: '0',
      },
    });
  });

  it('updates a catalog id and preserves fields omitted from the DTO', async () => {
    tx.plan_catalog.findUnique.mockResolvedValue({
      id: 'catalog-1',
      name: 'growth',
      monthly_price_cents: 2999,
    });
    tx.plan_definitions.findUnique.mockResolvedValue({
      id: 'definition-1',
      tier: 'growth',
    });

    const id = await upsertPlatformPlanAggregate(prisma, {
      id: 'catalog-1',
      name: 'Growth Plus',
      tier: 'growth',
    });

    expect(id).toBe('catalog-1');
    expect(tx.plan_catalog.update).toHaveBeenCalledWith({
      where: { id: 'catalog-1' },
      data: { display_name: 'Growth Plus' },
    });
    expect(tx.plan_definitions.update).toHaveBeenCalledWith({
      where: { id: 'definition-1' },
      data: { name: 'Growth Plus', tier: 'growth' },
    });
    expect(tx.plan_catalog.update.mock.calls[0][0].data).not.toHaveProperty(
      'features',
    );
  });

  it('maps a legacy plan_definitions id to its assignable catalog row', async () => {
    tx.plan_catalog.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'catalog-1',
        name: 'growth',
        monthly_price_cents: 2999,
      });
    tx.plan_definitions.findUnique.mockResolvedValue({
      id: 'definition-1',
      tier: 'growth',
    });

    const id = await upsertPlatformPlanAggregate(prisma, {
      id: 'definition-1',
      name: 'Growth',
      tier: 'growth',
      monthly_price: '35.00',
    });

    expect(id).toBe('catalog-1');
    expect(tx.plan_catalog.findUnique).toHaveBeenNthCalledWith(2, {
      where: { name: 'growth' },
      select: { id: true, name: true, monthly_price_cents: true },
    });
    expect(tx.plan_catalog.update).toHaveBeenCalledWith({
      where: { id: 'catalog-1' },
      data: { display_name: 'Growth', monthly_price_cents: 3500 },
    });
  });

  it('fails closed when neither catalog nor legacy id exists', async () => {
    tx.plan_catalog.findUnique.mockResolvedValue(null);
    tx.plan_definitions.findUnique.mockResolvedValue(null);

    await expect(
      upsertPlatformPlanAggregate(prisma, {
        id: 'missing',
        name: 'Missing',
        tier: 'missing',
      }),
    ).rejects.toThrow('Subscription plan does not exist');
    expect(tx.plan_catalog.update).not.toHaveBeenCalled();
    expect(tx.plan_definitions.update).not.toHaveBeenCalled();
  });

  it('fails closed when a legacy definition has no assignable catalog row', async () => {
    tx.plan_catalog.findUnique.mockResolvedValue(null);
    tx.plan_definitions.findUnique.mockResolvedValue({
      id: 'definition-1',
      tier: 'orphan',
    });

    await expect(
      upsertPlatformPlanAggregate(prisma, {
        id: 'definition-1',
        name: 'Orphan',
        tier: 'orphan',
      }),
    ).rejects.toThrow('Subscription plan is not assignable');
    expect(tx.plan_catalog.update).not.toHaveBeenCalled();
  });

  it('rejects tier renames before writes to protect assignments and entitlements', async () => {
    tx.plan_catalog.findUnique.mockResolvedValue({
      id: 'catalog-1',
      name: 'growth',
      monthly_price_cents: 2999,
    });
    tx.plan_definitions.findUnique.mockResolvedValue({
      id: 'definition-1',
      tier: 'growth',
    });

    await expect(
      upsertPlatformPlanAggregate(prisma, {
        id: 'catalog-1',
        name: 'Enterprise',
        tier: 'enterprise',
      }),
    ).rejects.toThrow('Subscription plan tier cannot be changed');
    expect(tx.plan_catalog.update).not.toHaveBeenCalled();
    expect(tx.plan_definitions.update).not.toHaveBeenCalled();
  });

  it('repairs a missing pricing projection without changing catalog features', async () => {
    tx.plan_catalog.findUnique.mockResolvedValue({
      id: 'catalog-1',
      name: 'growth',
      monthly_price_cents: 2999,
    });
    tx.plan_definitions.findUnique.mockResolvedValue(null);

    await upsertPlatformPlanAggregate(prisma, {
      id: 'catalog-1',
      name: 'Growth',
      tier: 'growth',
    });

    expect(tx.plan_definitions.create).toHaveBeenCalledWith({
      data: {
        name: 'Growth',
        tier: 'growth',
        monthly_price: '29.99',
        yearly_price: '359.88',
      },
    });
    expect(tx.plan_catalog.update.mock.calls[0][0].data).not.toHaveProperty(
      'features',
    );
  });

  it('uses supplied prices when repairing a missing pricing projection', async () => {
    tx.plan_catalog.findUnique.mockResolvedValue({
      id: 'catalog-1',
      name: 'growth',
      monthly_price_cents: 2999,
    });
    tx.plan_definitions.findUnique.mockResolvedValue(null);

    await upsertPlatformPlanAggregate(prisma, {
      id: 'catalog-1',
      name: 'Growth',
      tier: 'growth',
      monthly_price: '40.00',
      yearly_price: '400.00',
    });

    expect(tx.plan_definitions.create).toHaveBeenCalledWith({
      data: {
        name: 'Growth',
        tier: 'growth',
        monthly_price: '40.00',
        yearly_price: '400.00',
      },
    });
  });

  it('propagates a projection write failure so Prisma can roll back the catalog write', async () => {
    tx.plan_catalog.create.mockResolvedValue({ id: 'catalog-1' });
    tx.plan_definitions.create.mockRejectedValue(new Error('projection down'));

    await expect(
      upsertPlatformPlanAggregate(prisma, {
        name: 'Growth',
        tier: 'growth',
      }),
    ).rejects.toThrow('projection down');
    expect(transaction).toHaveBeenCalledTimes(1);
  });
});
