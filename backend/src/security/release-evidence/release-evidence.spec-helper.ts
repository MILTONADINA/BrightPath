import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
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

/** An admitted release manifest that passes parseManifest. */
export const manifestBytes = () =>
  JSON.stringify({
    schema_version: 1,
    manifest_id: 'm-1',
    sequence: 1,
    predecessor_digest: null,
    not_before: '2026-01-01T00:00:00Z',
    not_after: '2027-01-01T00:00:00Z',
    target_environment: 'test',
    cohort_key: 'cohort',
    profile: {
      profile_key: 'p',
      version: 1,
      bindings: Object.fromEntries(
        [
          'jurisdiction',
          'institution',
          'locale',
          'device',
          'identity',
          'provider',
          'journey_data_owner',
        ].map((k) => [k, 'x']),
      ),
    },
    artifact_set_digest: ARTIFACT,
    operation_catalogue_digest: CATALOGUE,
    dependency_graph_digest: 'd'.repeat(64),
    configuration_digest: 'd'.repeat(64),
    evidence_digest: 'd'.repeat(64),
    issuer: 'test',
    provenance: { commit_sha: 'e'.repeat(40), ci_run_ref: 'run' },
    controls: {
      suspendable: true,
      revocable: true,
      rollback_to_digest: null,
    },
    enabled_operations: [],
  });

export const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });

type Row = Record<string, unknown> & { id: string; captured_at: Date };

/** In-memory release_evidence, release_manifests and audit facts. */
export function fakeStore() {
  const store = {
    records: [] as Row[],
    audits: [] as Array<Record<string, unknown>>,
    releaseReads: 0,
    manifestBytes: manifestBytes(),
    hideIntentOnce: false,
    failWrite: null as Error | null,
    prisma: undefined as unknown as PrismaService,
  };
  let clock = 0;
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  const tables = {
    release_manifests: {
      findUnique: ({ where }: { where: { manifest_digest: string } }) => {
        store.releaseReads += 1;
        return Promise.resolve(
          where.manifest_digest === RELEASE
            ? { manifest_bytes: store.manifestBytes }
            : null,
        );
      },
    },
    release_evidence: {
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
  store.prisma = asPrisma({
    ...tables,
    $transaction: async (run: (tx: unknown) => Promise<unknown>) => run(tables),
  });
  return store;
}
