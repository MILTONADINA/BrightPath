/**
 * GR-AC4: every school query is predicated on tenant AND school. Each read is
 * made with one of the two wrong, against a record that exists, so removing
 * either predicate from any query makes its case fail.
 */
import { randomUUID } from 'crypto';
import { governedStore } from './governed.stores';
import {
  asPrisma,
  governedMemory,
} from './testing/governed-memory.spec-helper';

const own = { tenantId: randomUUID(), organizationId: randomUUID() };
const otherSchool = { ...own, organizationId: randomUUID() };
const otherTenant = { ...own, tenantId: randomUUID() };
const NOW = new Date('2100-01-01T00:00:00Z');
const HOLD = {
  action: 'PLACE',
  targetType: 'file_object',
  targetId: randomUUID(),
  holdRef: 'case-1',
  purpose: 'p',
  legalHold: false,
  expiresAt: null,
};

async function seeded() {
  const prisma = asPrisma(governedMemory({}));
  const store = governedStore(prisma, own);
  const draft = await store.createDraft({
    family: 'evidence_hold',
    record_key: 'k',
    version: 1,
    content: HOLD,
    drafted_by: randomUUID(),
    intent_id: randomUUID(),
    request_digest: 'd',
  });
  const intent_id = randomUUID();
  await store.createPublication(draft, {
    draft_id: draft.id,
    drafted_by: draft.drafted_by,
    published_by: randomUUID(),
    published_at: new Date(),
    intent_id,
    request_digest: 'd',
  });
  const row = await store.byId('evidence_hold', draft.id);
  return { prisma, id: draft.id, intent: row!, publicationIntent: intent_id };
}

type Seed = Awaited<ReturnType<typeof seeded>>;
type Store = ReturnType<typeof governedStore>;

const READS: [string, (store: Store, seed: Seed) => Promise<unknown>][] = [
  ['latest', (s) => s.latest('evidence_hold', 'k')],
  ['latestPublished', (s) => s.latestPublished('evidence_hold', 'k', NOW)],
  ['byId', (s, seed) => s.byId('evidence_hold', seed.id)],
  [
    'publicationByIntent',
    (s, seed) => s.publicationByIntent(seed.publicationIntent),
  ],
  ['page', (s) => s.page('evidence_hold', 10)],
  ['inForcePage', (s) => s.inForcePage('evidence_hold', '', NOW, undefined)],
];

describe('GR-AC4 school store isolation', () => {
  it.each(READS)(
    '%s reads nothing for another school or tenant',
    async (_name, read) => {
      const seed = await seeded();
      const found = async (scope: typeof own) => {
        const result = await read(governedStore(seed.prisma, scope), seed);
        return Array.isArray(result) ? result.length > 0 : result !== null;
      };
      expect(await found(own)).toBe(true);
      expect(await found(otherSchool)).toBe(false);
      expect(await found(otherTenant)).toBe(false);
    },
  );

  it('byIntent reads nothing for another school or tenant', async () => {
    const prisma = asPrisma(governedMemory({}));
    const intent = randomUUID();
    await governedStore(prisma, own).createDraft({
      family: 'evidence_hold',
      record_key: 'k',
      version: 1,
      content: HOLD,
      drafted_by: randomUUID(),
      intent_id: intent,
      request_digest: 'd',
    });
    const found = (scope: typeof own) =>
      governedStore(prisma, scope).byIntent(intent);
    expect(await found(own)).not.toBeNull();
    expect(await found(otherSchool)).toBeNull();
    expect(await found(otherTenant)).toBeNull();
  });
});
