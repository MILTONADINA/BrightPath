/**
 * In-memory Prisma + storage fakes for the feature 15 files-intake behaviour
 * specs. Only the query shapes the lifecycle uses are supported; an
 * unsupported filter throws so a spec can never pass vacuously.
 */
import type {
  FileObjectStore,
  FileTransferCapability,
  StoredObjectInspection,
} from './file-object-store';
import { PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS } from './file-lifecycle-policy';

type Row = Record<string, unknown>;

/** Range predicates compare numbers, strings, bigints or dates. */
const rangeKey = (value: unknown) => value as number | string | bigint | Date;

function matchValue(actual: unknown, cond: unknown): boolean {
  if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
    if ('gt' in cond) return rangeKey(actual) > rangeKey(cond.gt);
    if ('lte' in cond) return rangeKey(actual) <= rangeKey(cond.lte);
    if ('in' in cond) return (cond.in as unknown[]).includes(actual);
    throw new Error(`unsupported filter ${JSON.stringify(Object.keys(cond))}`);
  }
  return actual === cond;
}

export class FakeLifecycleDb {
  objects: Row[] = [];
  reservations: Row[] = [];
  evidence: Row[] = [];
  roles: Row[] = [];
  schools: Row[] = [];
  lockCalls: unknown[] = [];

  private matchObject = (row: Row, where: Row): boolean =>
    Object.entries(where).every(([key, cond]) => {
      if (key === 'file_reservations') {
        return this.reservations.some(
          (r) =>
            r.object_id === row.id &&
            this.matchReservation(r, (cond as { some: Row }).some),
        );
      }
      return matchValue(row[key], cond);
    });

  private matchReservation = (row: Row, where: Row): boolean =>
    Object.entries(where).every(([key, cond]) => {
      if (key === 'file_objects') {
        const object = this.objects.find((o) => o.id === row.object_id);
        return Boolean(object && this.matchObject(object, cond as Row));
      }
      return matchValue(row[key], cond);
    });

  private matchPlain = (row: Row, where: Row): boolean =>
    Object.entries(where).every(([key, cond]) => matchValue(row[key], cond));

  private withObject = (row: Row | undefined) =>
    row
      ? {
          ...row,
          file_objects: { ...this.objects.find((o) => o.id === row.object_id) },
        }
      : null;

  readonly client: any = {
    $executeRaw: (...args: unknown[]) => {
      this.lockCalls.push(args);
      return Promise.resolve(1);
    },
    $transaction: (work: (tx: any) => Promise<unknown>) => work(this.client),
    file_objects: {
      create: ({ data }: { data: Row }) => {
        const now = new Date();
        const row = {
          legal_hold: false,
          policy_version: null,
          created_at: now,
          updated_at: now,
          ...data,
        };
        this.objects.push(row);
        return Promise.resolve(row);
      },
      findUnique: ({ where }: { where: Row }) =>
        Promise.resolve(this.objects.find((o) => o.id === where.id) ?? null),
      findFirst: ({ where }: { where: Row }) =>
        Promise.resolve(
          this.objects.find((o) => this.matchObject(o, where)) ?? null,
        ),
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const hits = this.objects.filter((o) => this.matchObject(o, where));
        hits.forEach((o) => Object.assign(o, data));
        return Promise.resolve({ count: hits.length });
      },
      aggregate: ({ where }: { where: Row }) => {
        const sum = this.objects
          .filter((o) => this.matchObject(o, where))
          .reduce((acc, o) => acc + (o.bytes as bigint), BigInt(0));
        return Promise.resolve({ _sum: { bytes: sum } });
      },
    },
    file_reservations: {
      create: ({ data }: { data: Row }) => {
        const row = { created_at: new Date(), ...data };
        this.reservations.push(row);
        return Promise.resolve(row);
      },
      findFirst: ({ where }: { where: Row }) =>
        Promise.resolve(
          this.withObject(
            this.reservations.find((r) => this.matchReservation(r, where)),
          ),
        ),
      count: ({ where }: { where: Row }) =>
        Promise.resolve(
          this.reservations.filter((r) => this.matchReservation(r, where))
            .length,
        ),
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const hits = this.reservations.filter((r) =>
          this.matchReservation(r, where),
        );
        hits.forEach((r) => Object.assign(r, data));
        return Promise.resolve({ count: hits.length });
      },
    },
    file_scan_evidence: {
      findFirst: ({ where }: { where: Row }) =>
        Promise.resolve(
          this.evidence.find((e) => this.matchPlain(e, where)) ?? null,
        ),
      findMany: ({ where, take }: { where: Row; take: number }) =>
        Promise.resolve(
          this.evidence.filter((e) => this.matchPlain(e, where)).slice(0, take),
        ),
      create: ({ data }: { data: Row }) => {
        const row = { created_at: new Date(), ...data };
        this.evidence.push(row);
        return Promise.resolve(row);
      },
    },
    user_roles: {
      findMany: ({ where }: { where: Row }) =>
        Promise.resolve(this.roles.filter((r) => this.matchPlain(r, where))),
    },
    organizations: {
      findFirst: ({ where }: { where: Row }) =>
        Promise.resolve(
          this.schools.find(
            (s) => s.tenant_id === where.tenant_id && s.id === where.id,
          ) ?? null,
        ),
    },
  };
}

/** Storage fake that records issued capabilities and serves stored bytes. */
export class FakeObjectStore implements FileObjectStore {
  issued: { path: string; capability: FileTransferCapability }[] = [];
  stored = new Map<
    string,
    Omit<StoredObjectInspection, 'created_at'> &
      Partial<Pick<StoredObjectInspection, 'created_at'>>
  >();
  private counter = 0;

  issueUploadCapability(path: string): Promise<FileTransferCapability> {
    this.counter += 1;
    const capability = {
      url: `https://storage.example.test/upload/sign/opaque-${this.counter}?token=secret-${this.counter}`,
      expires_at: new Date(
        Date.now() + PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS * 1000,
      ),
    };
    this.issued.push({ path, capability });
    return Promise.resolve(capability);
  }

  /** Bytes stored without an explicit creation time count as just written. */
  inspect(path: string): Promise<StoredObjectInspection | null> {
    const stored = this.stored.get(path);
    return Promise.resolve(
      stored ? { created_at: new Date(), ...stored } : null,
    );
  }
}

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
export const SCHOOL_B = '33333333-3333-4333-8333-333333333333';
export const STAFF = '44444444-4444-4444-8444-444444444444';
export const OTHER_STAFF = '55555555-5555-4555-8555-555555555555';

export const PDF_HEAD = Uint8Array.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37,
]);

export function seedSchoolAuthority(db: FakeLifecycleDb, userId = STAFF): void {
  db.schools.push(
    { id: SCHOOL_A, tenant_id: TENANT },
    { id: SCHOOL_B, tenant_id: TENANT },
  );
  db.roles.push({
    user_id: userId,
    tenant_id: TENANT,
    role: 'teacher',
    organization_id: SCHOOL_A,
  });
}

export function callerFor(userId = STAFF, organizationIds = [SCHOOL_A]) {
  return {
    tenantId: TENANT,
    userId,
    roleScope: { tenantWide: false, organizationIds },
  };
}
