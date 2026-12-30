import {
  schemaPrismaFake,
  type RowMode,
  type SchemaPrismaFake,
} from '../boarding/schema-row-prisma.spec-helper';

/**
 * INV-CONTRACT-023: the schema-row Prisma double for the library
 * response-shape specs. The actor holds a tenant-wide librarian role row, so
 * `resolveLibraryActorScope` resolves for real; `replayLastIntent` makes the
 * next `library_intents` read return the intent the first write recorded, so
 * the spec drives the real replay path (`runLibraryIntent`).
 */
export const LIBRARIAN = '2f2e2d2c-2b2a-4928-a726-252423222120';

export function libraryShapeFake(mode: RowMode): SchemaPrismaFake {
  const fake = schemaPrismaFake(mode);
  fake.respond('user_roles.findMany', [
    { role: 'librarian', organization_id: null },
  ]);
  fake.respond('library_intents.findFirst', null);
  fake.respond('library_intent_conflicts.findFirst', null);
  return fake;
}

export function replayLastIntent(fake: SchemaPrismaFake): void {
  fake.queue('library_intents.findFirst', () => {
    const intents = fake.created.library_intents;
    return intents[intents.length - 1];
  });
}
