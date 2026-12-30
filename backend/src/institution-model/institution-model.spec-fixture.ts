import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import { InstitutionModelApprovalsService } from './institution-model-approvals.service';
import { InstitutionModelClaimsService } from './institution-model-claims.service';
import { InstitutionModelConsentService } from './institution-model-consent.service';
import { InstitutionModelMessagingService } from './institution-model-messaging.service';
import { InstitutionModelSandboxAdapter } from './institution-model-sandbox-adapter';
import { InstitutionModelController } from './institution-model.controller';
import { InstitutionModelMessagingController } from './institution-model-messaging.controller';
import type { InstitutionModelContext } from './institution-model-scope.helper';
import { scalarText } from '../common/scalar-text.helper';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const USER = '44444444-4444-4444-8444-444444444444';
export const SUBJECT = '55555555-5555-4555-8555-555555555555';
export const RECIPIENT = '66666666-6666-4666-8666-666666666666';
export const OTHER_RECIPIENT = '77777777-7777-4777-8777-777777777777';

export const schoolCtx: InstitutionModelContext = {
  tenantId: TENANT,
  userId: USER,
  organizationId: SCHOOL,
};

export const req = {
  user: { sub: USER, tenant_id: TENANT },
};

export interface RecordedCall {
  model: string;
  op: string;
  where?: Record<string, unknown>;
  inTransaction: boolean;
}

type Row = Record<string, unknown>;

/** Column defaults the database applies when the service omits a column. */
const DEFAULTS: Record<string, Row> = {
  institution_source_claims: {
    requested_status: null,
    matrix_evidence_ref: null,
  },
  institution_thank_you_messages: {
    status: 'queued',
    refusal: null,
    sandbox_receipt_ref: null,
    dispatched_at: null,
    necessity_approved: false,
    claims_provider_confirmation: false,
    body_fields: [],
  },
  institution_message_consents: { current_recipient_id: null },
};

export interface FakeOptions {
  /** Role rows for the acting user; organization_id null means tenant-wide. */
  roles?: Array<{ role: string; organization_id: string | null }>;
}

/**
 * In-memory Prisma double. It matches `where` by equality, records every call
 * with the `where` it was given, and marks whether the call ran inside
 * $transaction. Only the delegates the institution-model services use exist.
 */
export function createFakePrisma(options: FakeOptions = {}) {
  const tables: Record<string, Row[]> = {};
  const calls: RecordedCall[] = [];
  let txDepth = 0;
  let seq = 0;
  const rowsOf = (name: string) => (tables[name] ??= []);
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  /** Honours orderBy on created_at/id; ties break on insertion order. */
  const ordered = (rows: Row[], orderBy: Array<Row> = []) => {
    const keys = orderBy.flatMap((entry) => Object.entries(entry));
    return [...rows].sort((a, b) => {
      for (const [key, dir] of keys) {
        const left =
          a[key] instanceof Date ? a[key].getTime() : scalarText(a[key]);
        const right =
          b[key] instanceof Date ? b[key].getTime() : scalarText(b[key]);
        if (left !== right) {
          const asc = left < right ? -1 : 1;
          return dir === 'desc' ? -asc : asc;
        }
      }
      return (a._seq as number) - (b._seq as number);
    });
  };
  const record = (model: string, op: string, where?: Row) =>
    calls.push({ model, op, where, inTransaction: txDepth > 0 });

  const delegate = (name: string) => ({
    findFirst: ({
      where = {},
      orderBy,
    }: { where?: Row; orderBy?: Row[] } = {}) => {
      record(name, 'findFirst', where);
      return Promise.resolve(
        ordered(
          rowsOf(name).filter((row) => matches(row, where)),
          orderBy,
        )[0] ?? null,
      );
    },
    findMany: ({
      where = {},
      take,
      skip = 0,
      orderBy,
    }: { where?: Row; take?: number; skip?: number; orderBy?: Row[] } = {}) => {
      record(name, 'findMany', where);
      return Promise.resolve(
        ordered(
          rowsOf(name).filter((row) => matches(row, where)),
          orderBy,
        ).slice(skip, skip + (take ?? Number.MAX_SAFE_INTEGER)),
      );
    },
    create: ({ data }: { data: Row }) => {
      record(name, 'create', data);
      seq += 1;
      const row: Row = {
        id: `${name}-${seq}`,
        _seq: seq,
        created_at: new Date(),
        ...DEFAULTS[name],
        ...data,
      };
      rowsOf(name).push(row);
      return Promise.resolve(row);
    },
    update: ({ where, data }: { where: Row; data: Row }) => {
      record(name, 'update', where);
      const row = rowsOf(name).find((r) => matches(r, where));
      if (!row) return Promise.reject(new Error(`no row for ${name}`));
      Object.assign(row, data);
      return Promise.resolve(row);
    },
    updateMany: ({ where, data }: { where: Row; data: Row }) => {
      record(name, 'updateMany', where);
      const hit = rowsOf(name).filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return Promise.resolve({ count: hit.length });
    },
  });

  const prismaLike = {
    ...Object.fromEntries(
      [
        'institution_source_claims',
        'institution_outcome_approvals',
        'institution_message_consents',
        'institution_thank_you_messages',
      ].map((name) => [name, delegate(name)]),
    ),
    organizations: {
      findFirst: ({ where = {} }: { where?: Row } = {}) => {
        record('organizations', 'findFirst', where);
        const known =
          (where.id === SCHOOL || where.id === OTHER_SCHOOL) &&
          where.tenant_id === TENANT;
        return Promise.resolve(known ? { id: where.id } : null);
      },
    },
    user_roles: {
      findMany: ({ where = {} }: { where?: Row } = {}) => {
        record('user_roles', 'findMany', where);
        return Promise.resolve(
          options.roles ?? [{ role: UserRole.ADMIN, organization_id: null }],
        );
      },
    },
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        record('audit_logs', 'create', data);
        rowsOf('audit_logs').push({ id: `audit-${++seq}`, ...data });
        return Promise.resolve(data);
      },
    },
    $transaction: async <T>(work: (tx: unknown) => Promise<T>): Promise<T> => {
      txDepth += 1;
      try {
        return await work(prismaLike);
      } finally {
        txDepth -= 1;
      }
    },
  };

  const prisma = Object.assign(
    Object.create(PrismaService.prototype) as PrismaService,
    prismaLike,
  );
  return { prisma, tables, calls, rowsOf };
}

/** Wires the real services and controllers over one fake Prisma. */
export function buildInstitutionModel(options: FakeOptions = {}) {
  const fake = createFakePrisma(options);
  const sandbox = new InstitutionModelSandboxAdapter();
  const claims = new InstitutionModelClaimsService(fake.prisma);
  const approvals = new InstitutionModelApprovalsService(fake.prisma);
  const consent = new InstitutionModelConsentService(fake.prisma);
  const messaging = new InstitutionModelMessagingService(fake.prisma, sandbox);
  return {
    ...fake,
    claims,
    approvals,
    consent,
    messaging,
    controller: new InstitutionModelController(claims, approvals),
    messagingController: new InstitutionModelMessagingController(
      messaging,
      consent,
    ),
  };
}
