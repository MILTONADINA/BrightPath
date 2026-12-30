import { randomUUID } from 'crypto';
import type { LeafScope } from './activities-facts.port';
import {
  GRANTED_AUDIENCE,
  grantingFacts,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

/**
 * Response-shape fixtures (INV-CONTRACT-023): uuid identifiers wherever the
 * column is `@db.Uuid`, so the published `format: 'uuid'` is checked against
 * values shaped like production's.
 */
export const SHAPE_SCOPE: LeafScope = {
  tenantId: '0a000000-0000-4000-8000-000000000001',
  organizationId: '0b000000-0000-4000-8000-000000000001',
};
export const SHAPE_ACTOR = '0c000000-0000-4000-8000-000000000001';
export const SHAPE_ACTIVITY = '0d000000-0000-4000-8000-000000000001';
export const SHAPE_LEARNER = '0e000000-0000-4000-8000-000000000001';
export const SHAPE_NOW = new Date('2026-11-20T09:30:00.000Z');
export { GRANTED_AUDIENCE };

/** Facts that grant, with uuid consent and custody references. */
export function shapeFacts() {
  const facts = grantingFacts();
  facts.readConsent.mockResolvedValue({
    state: 'GRANTED',
    consentRef: randomUUID(),
    checkedAt: SHAPE_NOW,
    grantedAudience: GRANTED_AUDIENCE,
  });
  facts.readCustody.mockResolvedValue({
    state: 'RESOLVED',
    custodyRef: randomUUID(),
    checkedAt: SHAPE_NOW,
  });
  return facts;
}

/**
 * The BP-ACTIVITY Prisma double whose `create` returns what Postgres would:
 * the inserted columns plus a generated id (and `defaults` for the model's
 * database-defaulted and nullable columns the insert omits).
 */
export function shapePrisma(
  defaults: Record<string, Record<string, unknown>> = {},
) {
  const prisma = mockPrisma();
  for (const [name, model] of Object.entries(prisma)) {
    if (typeof model !== 'object' || model === null || !('create' in model)) {
      continue;
    }
    model.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: randomUUID(),
          ...(defaults[name] ?? {}),
          ...data,
        }),
    );
  }
  return prisma;
}
