/* Test-only fakes for the feature 54 file lifecycle and issuance specs. */
import { randomUUID } from 'crypto';
import * as capabilities from '../common/capabilities/file-issuance.capabilities';
import type {
  FileObjectStorePort,
  StoredObjectVersion,
  WriteOnceOutcome,
} from './file-object-store.port';
import type { FileLifecycleScope } from './file-lifecycle.types';
import { sha256Hex } from './file-byte-verification.helper';
import { STAGING_BUCKET } from './file-object-store.port';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const ACTOR = '44444444-4444-4444-8444-444444444444';

export function scope(
  overrides: Partial<FileLifecycleScope> = {},
): FileLifecycleScope {
  return {
    tenantId: TENANT,
    organizationId: SCHOOL,
    actorId: ACTOR,
    roles: ['admin'],
    ...overrides,
  };
}

/** Grant the listed capabilities (or all) to every role for one spec. */
export function grantCapabilities(
  granted: readonly capabilities.FileIssuanceCapability[] | 'all' = 'all',
): jest.SpyInstance {
  return jest
    .spyOn(capabilities, 'rolesHoldFileIssuanceCapability')
    .mockImplementation(
      (_roles, capability) => granted === 'all' || granted.includes(capability),
    );
}

export const PDF_BYTES = Buffer.concat([
  Buffer.from('%PDF-1.7\n'),
  Buffer.from('verified report body'),
]);
export const OVERWRITE_BYTES = Buffer.concat([
  Buffer.from('%PDF-1.7\n'),
  Buffer.from('attacker replacement!'),
]);

/** In-memory object store whose staging objects stay overwritable (replay). */
export class InMemoryObjectStore implements FileObjectStorePort {
  readonly objects = new Map<string, StoredObjectVersion>();
  private seq = 0;
  /** Hook run between reading staging bytes and the promoted write. */
  onBeforeWrite?: () => void;

  put(bucket: string, path: string, bytes: Buffer): void {
    this.seq += 1;
    this.objects.set(`${bucket}/${path}`, { version: `v${this.seq}`, bytes });
  }

  readObject(bucket: string, path: string) {
    const found = this.objects.get(`${bucket}/${path}`);
    return Promise.resolve(
      found ? { ...found, bytes: Buffer.from(found.bytes) } : null,
    );
  }

  writeOnce(
    bucket: string,
    path: string,
    bytes: Buffer,
  ): Promise<WriteOnceOutcome> {
    // The injected hook throws inside the executor, so it rejects.
    return new Promise<WriteOnceOutcome>((resolve) => {
      this.onBeforeWrite?.();
      if (this.objects.has(`${bucket}/${path}`)) return resolve('EXISTS');
      this.put(bucket, path, bytes);
      resolve('CREATED');
    });
  }

  createUploadCapability(bucket: string, path: string) {
    return Promise.resolve({
      url: `memory://${bucket}/upload-capability/${path.length}`,
    });
  }

  signRead(bucket: string, path: string) {
    return Promise.resolve(`memory://${bucket}/read/${path.length}`);
  }
}

type Row = Record<string, unknown>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond === null) return value === null || value === undefined;
    if (cond instanceof Date)
      return value instanceof Date && value.getTime() === cond.getTime();
    if (typeof cond === 'object' && cond !== null) {
      const c = cond as Record<string, unknown>;
      if ('gt' in c) return value instanceof Date && value > (c.gt as Date);
      if ('lt' in c) return (value as string | Date) < (c.lt as string | Date);
      if ('in' in c) return (c.in as unknown[]).includes(value);
      if ('not' in c) return value !== c.not;
      return true;
    }
    return value === cond;
  });
}

/** Minimal in-memory table with the Prisma calls the feature uses. */
export class FakeTable {
  rows: Row[] = [];
  constructor(private readonly defaults: () => Row = () => ({})) {}

  findFirst(args: { where: Row }) {
    return Promise.resolve(
      this.rows.find((r) => matches(r, args.where)) ?? null,
    );
  }
  findMany(args: { where: Row; take?: number }) {
    const found = this.rows.filter((r) => matches(r, args.where));
    return Promise.resolve(found.slice(0, args.take ?? found.length));
  }
  count(args: { where: Row }) {
    return Promise.resolve(
      this.rows.filter((r) => matches(r, args.where)).length,
    );
  }
  create(args: { data: Row }): Promise<Row> {
    const row: Row = { id: randomUUID(), ...this.defaults(), ...args.data };
    this.rows.push(row);
    return Promise.resolve(row);
  }
  updateMany(args: { where: Row; data: Row }) {
    const hit = this.rows.filter((r) => matches(r, args.where));
    hit.forEach((r) => Object.assign(r, args.data));
    return Promise.resolve({ count: hit.length });
  }
}

export function fileRowDefaults(): Row {
  return {
    lifecycle_state: 'QUARANTINED',
    deleted_at: null,
    conflict_id: null,
    attached_entity_id: null,
    attached_entity_type: null,
    promoted_object_ref: null,
    promoted_digest: null,
    state_changed_at: new Date(),
    created_at: new Date(),
  };
}

/** Fake PrismaService: file tables, issued documents, one operational school. */
export function fakePrisma(schools: string[] = [SCHOOL]) {
  const prisma = {
    file_records: new FakeTable(fileRowDefaults),
    file_upload_intents: new FakeTable(() => ({ consumed_at: null })),
    issued_documents: new FakeTable(() => ({
      state: 'REQUESTED',
      attempt_count: 0,
      state_changed_at: new Date(),
      created_at: new Date(),
    })),
    audit_logs: new FakeTable(),
    organizations: {
      findFirst: (args: { where: { tenant_id: string; id?: string } }) =>
        Promise.resolve(
          args.where.tenant_id === TENANT &&
            args.where.id &&
            schools.includes(args.where.id)
            ? { id: args.where.id }
            : null,
        ),
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> =>
      fn(prisma),
  };
  return prisma;
}

export async function seedIntent(
  prisma: ReturnType<typeof fakePrisma>,
  overrides: Row = {},
): Promise<Row> {
  return prisma.file_upload_intents.create({
    data: {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      path: `${randomUUID()}/${randomUUID()}`,
      requested_by: ACTOR,
      category: 'document',
      file_name: 'report.pdf',
      mime_type: 'application/pdf',
      size_bytes: BigInt(PDF_BYTES.length),
      expires_at: new Date(Date.now() + 60_000),
      ...overrides,
    },
  });
}

/** A confirmed, verified, still-quarantined row with its staging bytes. */
export async function seedQuarantined(
  prisma: ReturnType<typeof fakePrisma>,
  store: InMemoryObjectStore,
  overrides: Record<string, unknown> = {},
) {
  const row = await prisma.file_records.create({
    data: {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      path: 'opaque/staging-key',
      file_name: 'r.pdf',
      mime_type: 'application/pdf',
      verified_digest: sha256Hex(PDF_BYTES),
      ...overrides,
    },
  });
  store.put(STAGING_BUCKET, row.path as string, PDF_BYTES);
  return row;
}
