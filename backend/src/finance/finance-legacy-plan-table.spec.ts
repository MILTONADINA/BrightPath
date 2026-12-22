import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { upsertPlatformPlanAggregate } from '../platform/platform-plan-catalog-write.helper';

/** Feature 19 FR-034: the legacy table has no writer and must gain none. */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /(?<!\.spec|\.test|\.spec-helper)\.ts$/.test(entry.name)
      ? [path]
      : [];
  });
}

describe('FR-034 the legacy subscription plan table gains no writer', () => {
  it('FR-034-AC-1 the platform plan write reaches the price list only', async () => {
    const written: string[] = [];
    const model = (name: string) => ({
      create: jest.fn(async () => {
        written.push(name);
        return { id: 'plan-1' };
      }),
    });
    const tx = {
      plan_catalog: model('plan_catalog'),
      plan_definitions: model('plan_definitions'),
      subscription_plans: model('subscription_plans'),
    };
    const prisma = {
      $transaction: async (fn: (db: typeof tx) => Promise<unknown>) => fn(tx),
    };
    await upsertPlatformPlanAggregate(prisma as never, {
      name: 'Synthetic plan',
      tier: 'standard',
      monthly_price: '10.00',
      yearly_price: '100.00',
    });
    expect(written).toEqual(['plan_catalog', 'plan_definitions']);
  });

  it('FR-034 no backend source creates or changes subscription_plans', () => {
    const writer =
      /subscription_plans\s*\.\s*(create|createMany|update|updateMany|upsert)\b|(INSERT\s+INTO|UPDATE)\s+(public\.)?"?subscription_plans\b/i;
    const root = resolve(__dirname, '..');
    const offenders = sources(root).filter((file) =>
      writer.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
