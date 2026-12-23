import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as ts from 'typescript';
import { upsertPlatformPlanAggregate } from '../platform/platform-plan-catalog-write.helper';

/** A name in code or in a string; comments are not parsed into nodes. */
function reachesLegacyTable(text: string): boolean {
  const visit = (node: ts.Node): boolean =>
    ((ts.isIdentifier(node) ||
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node)) &&
      /\bsubscription_plans\b/i.test(node.text)) ||
    (ts.forEachChild(node, visit) ?? false);
  return visit(
    ts.createSourceFile('source.ts', text, ts.ScriptTarget.Latest, true),
  );
}

/** Feature 19 FR-034: nothing reads or writes the legacy table. */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /(?<!\.spec|\.test|\.spec-helper)\.ts$/.test(entry.name)
      ? [path]
      : [];
  });
}

describe('FR-034 the legacy subscription plan table is not used', () => {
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

  it('FR-034-AC-1 finds the legacy table in every way of reaching it', () => {
    for (const planted of [
      'tx.subscription_plans.findMany({})',
      'tx.tenants.update({ data: { subscription_plans: { create: {} } } })',
      'const { subscription_plans: legacy } = prisma; legacy.create({})',
      "prisma['subscription_plans'].deleteMany({})",
      'db.$executeRaw`UPDATE "public"."subscription_plans" SET name = ${n}`',
      'db.$executeRaw`DELETE FROM public.subscription_plans`',
      'db.$queryRawUnsafe("SELECT * FROM subscription_plans")',
      'db.$queryRaw`SELECT ${a} FROM subscription_plans WHERE id = ${b}`',
    ])
      expect([planted, reachesLegacyTable(planted)]).toEqual([planted, true]);
    expect(
      reachesLegacyTable(
        '// subscription_plans\n/* subscription_plans */ const x = tx.plan_catalog;',
      ),
    ).toBe(false);
  });

  it('FR-034-AC-1 no backend source reads or writes subscription_plans', () => {
    const root = resolve(__dirname, '..');
    const offenders = sources(root).filter((file) =>
      reachesLegacyTable(readFileSync(file, 'utf8')),
    );
    expect(offenders.map((file) => file.slice(root.length + 1))).toEqual([]);
  });
});
