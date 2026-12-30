import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * Response-shape spec support (INV-CONTRACT-023): the feature 08 Prisma double
 * whose `create` stores a full row (database defaults included) that
 * `findUnique({ where: { intent_id } })` answers afterwards, wrapped so every
 * result honours `select` like the real client. A service that returns a
 * selected row is then judged on the columns production returns.
 */
export const SHAPE_NOW = new Date('2026-11-10T12:00:00Z');

type Delegate = ReturnType<
  typeof cohortProfilesPrismaDouble
>['performance_budgets'];

function storing(
  delegate: Delegate,
  id: string,
  defaults: Record<string, unknown> = {},
): void {
  const rows: Record<string, unknown>[] = [];
  delegate.create.mockImplementation(
    ({ data }: { data: Record<string, unknown> }) => {
      const row = { id, created_at: SHAPE_NOW, ...defaults, ...data };
      rows.push(row);
      return Promise.resolve(row);
    },
  );
  delegate.findUnique.mockImplementation(
    ({ where }: { where: { intent_id?: string } }) =>
      Promise.resolve(
        rows.find((row) => row.intent_id === where.intent_id) ?? null,
      ),
  );
}

export function cohortShapeWorld() {
  const raw = cohortProfilesPrismaDouble();
  storing(raw.signal_inventories, '11111111-1111-4111-8111-111111111111');
  storing(raw.performance_budgets, '22222222-2222-4222-8222-222222222222');
  storing(raw.locale_admissions, '33333333-3333-4333-8333-333333333333');
  storing(raw.manifest_transitions, '44444444-4444-4444-8444-444444444444');
  storing(raw.release_manifests, '55555555-5555-4555-8555-555555555555', {
    state_changed_at: SHAPE_NOW,
  });
  return { raw, prisma: selectHonouringPrisma(raw) };
}
