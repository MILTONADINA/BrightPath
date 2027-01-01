import { Prisma } from '@prisma/client';
import { injectedPrisma } from '../../auth/duty-conflicts/injected-double.spec-helper';
import type { ReleaseEvidenceProducer } from './release-evidence-producer.port';
import type { RecordReleaseEvidenceDto } from './record-release-evidence.dto';

export const RELEASE = '1'.repeat(64);
export const ARTIFACT = 'a'.repeat(64);
export const CATALOGUE = 'b'.repeat(64);
export const TREE = 'c'.repeat(40);
export const INTENT = '11111111-1111-4111-8111-111111111111';
export const PRODUCER: ReleaseEvidenceProducer = {
  producerId: '55555555-5555-4555-8555-555555555555',
  producerKind: 'RELEASE_PIPELINE',
};

export const validBody = (): RecordReleaseEvidenceDto => ({
  intent_id: INTENT,
  release_manifest_digest: RELEASE,
  artifact_digest: ARTIFACT,
  surface: 'backend',
  tree_hash: TREE,
  kind: 'SCAN',
  result: 'PASS',
  population_count: 12,
});

export const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });

type Row = Record<string, unknown> & { id: string; captured_at: Date };

/** In-memory release_evidence, release_profile_manifests and audit facts. */
export async function fakeStore() {
  const store: {
    records: Row[];
    audits: Array<Record<string, unknown>>;
    releaseReads: number;
    catalogueDigest: string;
    hideIntentOnce: boolean;
    failWrite: Error | null;
  } = {
    records: [],
    audits: [],
    releaseReads: 0,
    catalogueDigest: CATALOGUE,
    hideIntentOnce: false,
    failWrite: null,
  };
  let clock = 0;
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  const tables = {
    release_profile_manifests: {
      findFirst: ({ where }: { where: { manifest_digest: string } }) => {
        store.releaseReads += 1;
        return Promise.resolve(
          where.manifest_digest === RELEASE
            ? {
                artifact_manifest_id: ARTIFACT,
                catalogue_digest: store.catalogueDigest,
              }
            : null,
        );
      },
    },
    release_evidence: {
      findMany: () => Promise.resolve([...store.records].reverse()),
      findUnique: ({ where }: { where: Record<string, unknown> }) => {
        if ('intent_id' in where && store.hideIntentOnce) {
          store.hideIntentOnce = false;
          return Promise.resolve(null);
        }
        return Promise.resolve(
          store.records.find((r) => matches(r, where)) ?? null,
        );
      },
      findFirst: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          [...store.records].reverse().find((r) => matches(r, where)) ?? null,
        ),
      create: ({ data }: { data: Record<string, unknown> }) => {
        if (store.failWrite) throw store.failWrite;
        if (store.records.some((r) => r.intent_id === data.intent_id))
          throw uniqueViolation();
        clock += 1;
        const row = {
          ...data,
          id: `00000000-0000-4000-8000-${String(clock).padStart(12, '0')}`,
          captured_at: new Date(Date.UTC(2026, 0, 1, 0, 0, clock)),
        } as Row;
        store.records.push(row);
        return Promise.resolve(row);
      },
    },
    control_plane_audit_facts: {
      create: ({ data }: { data: Record<string, unknown> }) => {
        store.audits.push(data);
        return Promise.resolve({ id: 'audit' });
      },
    },
  };
  const locks = { $executeRaw: () => Promise.resolve(1) };
  const prisma = await injectedPrisma({
    ...tables,
    $transaction: async (run: (tx: unknown) => Promise<unknown>) =>
      run({ ...tables, ...locks }),
  });
  // The tables read `store` itself, so it is extended, never copied.
  return Object.assign(store, { prisma });
}
