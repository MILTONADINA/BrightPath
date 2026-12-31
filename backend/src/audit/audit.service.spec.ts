import { InternalServerErrorException, Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService, type AuditLogParams } from './audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { pageAuditLogs } from './audit-log-page.helper';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { asPrisma, asTx } from '../common/testing/prisma-double.spec-helper';
import type { AuditFactInput } from './integrity/audit-fact.types';
import { AuditExportService } from './audit-export.service';
import { AuditVerifyService } from './audit-verify.service';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import {
  hmacAuditCheckpointSigner,
  type AuditCheckpointMirror,
} from './audit-checkpoint.port';
import { sealPendingAuditFacts } from './audit-chain.helper';
import { DomainException } from '../common/errors/domain.exception';
import type { SecurityAuditCreateExportDto } from './dto/security-audit.dto';
import type { AuditExportManifest } from '../common/graph-security-audit-policy-helper';
import { authorizeAuditDisclosure } from './audit-disclosure.helper';
import { resolveSecurityAuditActor } from './security-audit-actor.helper';
import {
  evaluateCompletionChain,
  evaluateCompletionIgnoringClaims,
  evaluateOperationEvidence,
} from './api-provider-observability.helper';
import {
  CURRENT,
  OP,
  passingTrace,
  STALE,
} from './api-provider-observability.spec-helper';

describe('AuditService', () => {
  let service: AuditService;

  const mockPrismaService = {
    audit_logs: {
      create: jest.fn().mockReturnValue({ catch: jest.fn() }),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('log', () => {
    it('should not throw when logging an audit event', () => {
      expect(() =>
        service.log({
          tenantId: 'tenant-1',
          userId: 'user-1',
          action: 'CREATE',
          resourceType: 'student',
          resourceId: 'student-1',
        }),
      ).not.toThrow();
    });

    it('should call prisma create with correct audit data', () => {
      service.log({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'UPDATE',
        resourceType: 'student',
        resourceId: 'student-1',
        changes: { name: 'New Name' },
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
      });

      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: 'user-1',
          action: 'UPDATE',
          resource_type: 'student',
          resource_id: 'student-1',
          changes: { name: 'New Name' },
          ip_address: '192.168.1.1',
          user_agent: 'Mozilla/5.0',
          status: 'success',
        }),
      });
    });

    it('should default changes to empty object when not provided', () => {
      service.log({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'DELETE',
        resourceType: 'student',
        resourceId: 'student-1',
      });

      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          changes: {},
        }),
      });
    });

    it('R70: a non-money mutation audit failure is warn-only; READ and money failures surface', async () => {
      // R70 asserted that logAwait swallowed every failure. INV-SEC-010 narrows
      // that: a best-effort mutation row may be dropped with a warning, but a
      // READ (PHI released unaudited) or a money event must reject.
      mockPrismaService.audit_logs.create.mockRejectedValue(
        new Error('db down'),
      );
      const params = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'CREATE' as const,
        resourceType: 'staff',
        resourceId: 'staff-1',
      };
      expect(() => service.log(params)).not.toThrow();
      await expect(service.logAwait(params)).resolves.toBeUndefined();
      await expect(
        service.logAwait({ ...params, action: 'READ' }),
      ).rejects.toThrow('db down');
      await expect(
        service.logAwait({ ...params, resourceType: 'Payment' }),
      ).rejects.toThrow('db down');
    });

    it.each(['failClosed', 'tx', 'fact'] as const)(
      'SEC-102: required audit errors preserve P2034 through logAwait: %p',
      async (mode) => {
        const original = new Prisma.PrismaClientKnownRequestError(
          'Synthetic contention',
          {
            code: 'P2034',
            clientVersion: Prisma.prismaVersion.client,
          },
        );
        const persistence = {
          audit_logs: {
            create: jest.fn((_args: Prisma.audit_logsCreateArgs) => {
              throw original;
            }),
          },
        } satisfies {
          audit_logs: Pick<Prisma.TransactionClient['audit_logs'], 'create'>;
        };
        const tx = asTx(persistence);
        const prisma = asPrisma({
          ...persistence,
          $transaction: jest.fn(() => {
            throw original;
          }),
        });
        const strictAudit = new AuditService(prisma);
        const fact: AuditFactInput = {
          tenantId: 'tenant-1',
          organizationId: 'school-1',
          factClass: 'MUTATION',
          catalogueOperationId: 'students.create',
          principalType: 'USER',
          principalId: 'user-1',
          decision: 'ALLOWED',
          reasonCategory: 'granted',
        };
        const opts =
          mode === 'tx'
            ? { tx }
            : mode === 'fact'
              ? { fact }
              : { failClosed: true };
        await expect(
          strictAudit.logAwait(
            {
              tenantId: 'tenant-1',
              userId: 'user-1',
              action: 'CREATE',
              resourceType: 'student',
            },
            opts,
          ),
        ).rejects.toBe(original);
      },
    );

    it.each([null, ''])(
      'refuses to persist an audit row whose tenant is %p (column is NOT NULL)',
      async (tenantId) => {
        const errorSpy = jest
          .spyOn(Logger.prototype, 'error')
          .mockImplementation(() => undefined);
        const params: AuditLogParams = {
          tenantId: 'tenant-1',
          userId: 'user-1',
          action: 'DELETE',
          resourceType: 'SubscriptionPlan',
        };
        Object.defineProperty(params, 'tenantId', { value: tenantId });
        await expect(service.logAwait(params)).resolves.toBeUndefined();
        expect(mockPrismaService.audit_logs.create).not.toHaveBeenCalled();
        expect(errorSpy).toHaveBeenCalledWith(
          'Audit log refused: no tenant (DELETE SubscriptionPlan)',
        );
        errorSpy.mockRestore();
      },
    );

    it.each([null, ''])(
      'THROWS for a READ audit whose tenant is %p so the PII is not released unaudited',
      async (tenantId) => {
        const errorSpy = jest
          .spyOn(Logger.prototype, 'error')
          .mockImplementation(() => undefined);
        const params: AuditLogParams = {
          tenantId: 'tenant-1',
          userId: 'user-1',
          action: 'READ',
          resourceType: 'MedicalRecord',
        };
        Object.defineProperty(params, 'tenantId', { value: tenantId });
        await expect(service.logAwait(params)).rejects.toThrow(
          InternalServerErrorException,
        );
        expect(mockPrismaService.audit_logs.create).not.toHaveBeenCalled();
        expect(() => service.log(params)).not.toThrow();
        await new Promise((resolve) => setImmediate(resolve));
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining('Audit log not persisted'),
        );
        errorSpy.mockRestore();
      },
    );

    it('should handle all action types', () => {
      for (const action of ['CREATE', 'UPDATE', 'DELETE'] as const) {
        jest.clearAllMocks();
        service.log({
          tenantId: 'tenant-1',
          userId: 'user-1',
          action,
          resourceType: 'test',
          resourceId: 'test-1',
        });

        expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
          data: expect.objectContaining({ action }),
        });
      }
    });
  });

  // =========================================================================
  // record (awaited write for POST /audit-logs)
  // =========================================================================

  describe('school_id attribution', () => {
    it('persists schoolId on the audit row when the writer knows the school', async () => {
      await service.logAwait({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'UPDATE',
        resourceType: 'Grade',
        resourceId: 'grade-1',
        schoolId: 'school-1',
      });
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ school_id: 'school-1' }),
        }),
      );
    });

    it('leaves school_id unset when the writer does not know the school', async () => {
      await service.logAwait({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'UPDATE',
        resourceType: 'Tenant',
        resourceId: 'tenant-1',
      });
      const data = mockPrismaService.audit_logs.create.mock.calls[0][0].data;
      expect(data.school_id).toBeUndefined();
    });
  });

  describe('record', () => {
    it('awaits a client-telemetry create without forging an authoritative audit', async () => {
      const row = { id: 'audit-1', action: 'client.reported' };
      mockPrismaService.audit_logs.create.mockResolvedValueOnce(row);

      const result = await service.record({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'void_invoice',
        resourceType: 'invoice',
        resourceId: 'inv-1',
        changes: { reason: 'duplicate' },
      });

      expect(result).toBe(row);
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: 'user-1',
          action: 'client.reported',
          resource_type: 'client_telemetry',
          resource_id: undefined,
          changes: {
            claimed_action: 'void_invoice',
            claimed_resource_type: 'invoice',
            claimed_resource_id: 'inv-1',
            metadata: { reason: 'duplicate' },
          },
          status: 'client_reported',
        }),
      });
    });

    it('records omitted client claims as null inside telemetry metadata', async () => {
      mockPrismaService.audit_logs.create.mockResolvedValueOnce({ id: 'a2' });

      await service.record({ tenantId: 'tenant-1', action: 'custom_event' });

      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'client.reported',
          resource_type: 'client_telemetry',
          resource_id: undefined,
          changes: {
            claimed_action: 'custom_event',
            claimed_resource_type: null,
            claimed_resource_id: null,
            metadata: {},
          },
          status: 'client_reported',
        }),
      });
    });
  });

  // =========================================================================
  // pageAuditLogs
  // =========================================================================

  describe('pageAuditLogs', () => {
    it('should return paginated audit logs', async () => {
      const logs = [
        {
          id: '1',
          action: 'CREATE',
          resource_type: 'student',
          created_at: new Date(),
        },
        {
          id: '2',
          action: 'UPDATE',
          resource_type: 'student',
          created_at: new Date(),
        },
      ];
      mockPrismaService.audit_logs.findMany.mockResolvedValue(logs);
      mockPrismaService.audit_logs.count.mockResolvedValue(15);

      const result = await pageAuditLogs(asPrisma(mockPrismaService), {
        tenantId: 'tenant-1',
        page: 1,
        limit: 10,
      });

      expect(result.data).toEqual(logs);
      expect(result.meta).toEqual({ total: 15, page: 1, limit: 10 });
    });

    it('should default to page 1 and limit 50', async () => {
      mockPrismaService.audit_logs.findMany.mockResolvedValue([]);
      mockPrismaService.audit_logs.count.mockResolvedValue(0);

      const result = await pageAuditLogs(asPrisma(mockPrismaService), {
        tenantId: 'tenant-1',
      });

      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(50);
      expect(mockPrismaService.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 50,
        }),
      );
    });

    it('should cap limit at 100', async () => {
      mockPrismaService.audit_logs.findMany.mockResolvedValue([]);
      mockPrismaService.audit_logs.count.mockResolvedValue(0);

      const result = await pageAuditLogs(asPrisma(mockPrismaService), {
        tenantId: 'tenant-1',
        limit: 500,
      });

      expect(result.meta.limit).toBe(100);
      expect(mockPrismaService.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });

    it('should filter by resourceType when provided', async () => {
      mockPrismaService.audit_logs.findMany.mockResolvedValue([]);
      mockPrismaService.audit_logs.count.mockResolvedValue(0);

      await pageAuditLogs(asPrisma(mockPrismaService), {
        tenantId: 'tenant-1',
        resourceType: 'student',
      });

      expect(mockPrismaService.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            resource_type: 'student',
          }),
        }),
      );
    });

    it('should filter by resourceId when provided', async () => {
      mockPrismaService.audit_logs.findMany.mockResolvedValue([]);
      mockPrismaService.audit_logs.count.mockResolvedValue(0);

      await pageAuditLogs(asPrisma(mockPrismaService), {
        tenantId: 'tenant-1',
        resourceType: 'student',
        resourceId: 'student-1',
      });

      expect(mockPrismaService.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            resource_id: 'student-1',
          }),
        }),
      );
    });

    it('should filter by userId when provided', async () => {
      mockPrismaService.audit_logs.findMany.mockResolvedValue([]);
      mockPrismaService.audit_logs.count.mockResolvedValue(0);

      await pageAuditLogs(asPrisma(mockPrismaService), {
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      expect(mockPrismaService.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            user_id: 'user-1',
          }),
        }),
      );
    });

    it('should order by created_at descending', async () => {
      mockPrismaService.audit_logs.findMany.mockResolvedValue([]);
      mockPrismaService.audit_logs.count.mockResolvedValue(0);

      await pageAuditLogs(asPrisma(mockPrismaService), {
        tenantId: 'tenant-1',
      });

      expect(mockPrismaService.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
      );
    });

    it('should calculate correct skip for page 3', async () => {
      mockPrismaService.audit_logs.findMany.mockResolvedValue([]);
      mockPrismaService.audit_logs.count.mockResolvedValue(0);

      await pageAuditLogs(asPrisma(mockPrismaService), {
        tenantId: 'tenant-1',
        page: 3,
        limit: 20,
      });

      expect(mockPrismaService.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 40,
          take: 20,
        }),
      );
    });
  });

  describe('log - fire and forget', () => {
    it('should not throw when DB persist fails', () => {
      mockPrismaService.audit_logs.create.mockRejectedValue(new Error('fail'));
      expect(() =>
        service.log({
          tenantId: 't1',
          userId: 'u1',
          action: 'CREATE',
          resourceType: 'student',
          resourceId: 'r1',
        }),
      ).not.toThrow();
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 78 D3/D4 anchors: an in-memory Prisma double that honours the
// where/orderBy/take shapes the real audit export, chain and verify code
// issue, so the REAL services run end to end (no live database, no keys).
// ---------------------------------------------------------------------------
type F78Row = Record<string, any>;
const f78Norm = (x: unknown) =>
  x instanceof Date ? x.getTime() : typeof x === 'bigint' ? Number(x) : x;
function f78Cond(v: unknown, c: unknown): boolean {
  if (c === undefined) return true;
  if (c === null) return v === null || v === undefined;
  if (typeof c === 'object' && !(c instanceof Date)) {
    const o = c as Record<string, unknown>;
    const x = f78Norm(v) as number;
    if ('not' in o && (o.not === null ? v == null : x === f78Norm(o.not)))
      return false;
    if ('gte' in o && !(v != null && x >= (f78Norm(o.gte) as number)))
      return false;
    if ('lte' in o && !(v != null && x <= (f78Norm(o.lte) as number)))
      return false;
    if ('gt' in o && !(v != null && x > (f78Norm(o.gt) as number)))
      return false;
    if ('lt' in o && !(v != null && x < (f78Norm(o.lt) as number)))
      return false;
    return true;
  }
  return f78Norm(v) === f78Norm(c);
}
function f78Table(name: string, rows: F78Row[], log: string[]) {
  const filter = (where: F78Row = {}) =>
    rows.filter((r) =>
      Object.entries(where).every(([k, c]) => f78Cond(r[k], c)),
    );
  const sort = (list: F78Row[], orderBy: unknown) => {
    const specs = ([] as F78Row[])
      .concat((orderBy as F78Row) ?? [])
      .flatMap((o) => Object.entries(o));
    return [...list].sort((a, b) => {
      for (const [k, d] of specs) {
        const x = f78Norm(a[k]) as number;
        const y = f78Norm(b[k]) as number;
        if (x !== y) return (x < y ? -1 : 1) * (d === 'asc' ? 1 : -1);
      }
      return 0;
    });
  };
  return {
    findMany: async (a: F78Row = {}) => {
      log.push(`${name}.findMany`);
      return sort(filter(a.where), a.orderBy)
        .slice(0, a.take ?? Infinity)
        .map((r) => ({ ...r }));
    },
    findFirst: async (a: F78Row = {}) => {
      log.push(`${name}.findFirst`);
      const hit = sort(filter(a.where), a.orderBy)[0];
      return hit ? { ...hit } : null;
    },
    count: async (a: F78Row = {}) => filter(a.where).length,
    create: async ({ data }: { data: F78Row }) => {
      if (
        name === 'audit_chain_checkpoints' &&
        rows.some(
          (r) =>
            r.chain_scope === data.chain_scope &&
            f78Norm(r.through_sequence) === f78Norm(data.through_sequence),
        )
      ) {
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      }
      const row = {
        id: randomUUID(),
        created_at: new Date(),
        granted_at: new Date(),
        ...data,
      };
      rows.push(row);
      log.push(`${name}.create${data.kind ? `:${data.kind}` : ''}`);
      return { ...row };
    },
    updateMany: async ({ where, data }: { where: F78Row; data: F78Row }) => {
      const hit = filter(where);
      hit.forEach((r) => Object.assign(r, data));
      log.push(`${name}.updateMany`);
      return { count: hit.length };
    },
  };
}
const F78_TABLES = [
  'audit_logs',
  'audit_chain_heads',
  'audit_chain_checkpoints',
  'audit_export_snapshots',
  'audit_disclosure_receipts',
  'audit_verification_runs',
  'audit_exceptional_grants',
  'schools',
] as const;
type F78Db = Record<(typeof F78_TABLES)[number], F78Row[]>;
function f78Prisma(db: F78Db) {
  const log: string[] = [];
  const prisma: F78Row = { log, db };
  for (const t of F78_TABLES) prisma[t] = f78Table(t, db[t], log);
  prisma.$transaction = (fn: (tx: unknown) => unknown) => fn(prisma);
  // lockChainHead: INSERT ... ON CONFLICT DO NOTHING, then SELECT ... FOR UPDATE.
  prisma.$executeRaw = async (
    _s: TemplateStringsArray,
    scope: string,
    tenantId: string,
    hash: string,
  ) => {
    if (!db.audit_chain_heads.some((h) => h.chain_scope === scope)) {
      db.audit_chain_heads.push({
        chain_scope: scope,
        tenant_id: tenantId,
        last_sequence: BigInt(0),
        last_hash: hash,
        updated_at: new Date(),
      });
    }
    return 1;
  };
  prisma.$queryRaw = async (
    _s: TemplateStringsArray,
    scope: string,
    tenantId: string,
  ) =>
    db.audit_chain_heads
      .filter((h) => h.chain_scope === scope && h.tenant_id === tenantId)
      .map((h) => ({ ...h }));
  return prisma as unknown as PrismaService & { log: string[]; db: F78Db };
}
function f78World(facts: number) {
  const db = Object.fromEntries(
    F78_TABLES.map((t) => [t, [] as F78Row[]]),
  ) as F78Db;
  for (let n = 1; n <= facts; n += 1) db.audit_logs.push(f78Fact(n));
  return db;
}
/** A backup/restore: a deep copy of the primary store; the mirror is NOT restored. */
function f78Restore(prisma: { db: F78Db }) {
  return f78Prisma(structuredClone(prisma.db));
}
function f78Fact(n: number): F78Row {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    tenant_id: F78_TENANT,
    school_id: '33333333-3333-4333-8333-333333333333',
    user_id: '44444444-4444-4444-8444-444444444444',
    action: 'UPDATE',
    resource_type: 'invoice',
    resource_id: '55555555-5555-4555-8555-555555555555',
    status: 'success',
    fact_class: 'AUTHORITATIVE',
    catalogue_operation_id: 'BP-FINANCE-INVOICE-UPDATE-001',
    intent_id: null,
    outcome_version: 1,
    correction_of: null,
    changes: { amount: `secret-payload-${n}` },
    ip_address: '203.0.113.9',
    user_agent: 'Mozilla/5.0 (X11; Linux x86_64)',
    ip_pseudonym: null,
    ua_class: null,
    created_at: new Date(Date.UTC(2026, 10, 1, 0, n)),
    chain_scope: null,
    sequence: null,
    prev_hash: null,
    event_hash: null,
  };
}
const F78_TENANT = '11111111-1111-4111-8111-111111111111';
function f78Custody() {
  const store = new Map<string, string>();
  const mirror: AuditCheckpointMirror = {
    put: async (scope, seq, doc) => {
      store.set(`${scope}:${seq}`, doc);
      return `mirror://${scope}/${seq}`;
    },
    get: async (scope, seq) => store.get(`${scope}:${seq}`) ?? null,
  };
  const signer = hmacAuditCheckpointSigner(
    'f78-test-key-v1',
    Buffer.from('feature-78-anchor-key', 'utf8'),
  );
  return { signer, mirror };
}
function f78Services(prisma: PrismaService, custody = f78Custody()) {
  const alerts = new AuditIntegrityAlertService(prisma);
  return {
    exports: new AuditExportService(
      prisma,
      custody.signer,
      custody.mirror,
      alerts,
    ),
    verify: new AuditVerifyService(
      prisma,
      custody.signer,
      custody.mirror,
      alerts,
    ),
    custody,
  };
}
const f78ExportDto = (intent = '66666666-6666-4666-8666-666666666666') =>
  ({
    intent_id: intent,
    purpose: 'LEGAL_HOLD',
    purpose_reference: 'CASE-2026-11',
    window_start: '2026-11-01T00:00:00.000Z',
    window_end: '2026-11-02T00:00:00.000Z',
    recipient: 'school counsel',
    destination: 'counsel secure share',
    irreversible_disclosure_acknowledged: true,
  }) as SecurityAuditCreateExportDto;

describe('AuditService', () => {
  const actor = {
    tenantId: F78_TENANT,
    userId: '77777777-7777-4777-8777-777777777777',
    support: false,
    grantId: null,
    organizationScope: { tenantWide: true, organizationIds: [] as string[] },
    correlationId: 'corr-78',
  };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  async function collect(body: AsyncGenerator<string>) {
    const lines: Record<string, any>[] = [];
    for await (const line of body) lines.push(JSON.parse(line));
    return lines;
  }

  it('exportSnapshot verifies the hash chain and checkpoint, keeps a stable cohort and detects alteration or truncation after a restore', async () => {
    const errors = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const prisma = f78Prisma(f78World(5));
    const { exports, verify, custody } = f78Services(prisma);

    // Snapshot: seals the five facts, checkpoints the head, captures the cohort.
    const snap = await exports.createSnapshot(actor, f78ExportDto());
    const manifest = snap.manifest as AuditExportManifest;
    expect(manifest).toMatchObject({
      fact_count: 5,
      first_sequence: 1,
      last_sequence: 5,
    });
    expect(manifest.checkpoint).toMatchObject({
      through_sequence: 5,
      head_hash: manifest.head_hash,
    });
    expect(custody.signer.verify(manifest.digest, manifest.signature)).toBe(
      true,
    );
    expect(await verify.verifyManifest(F78_TENANT, manifest)).toMatchObject({
      status: 'VERIFIED',
      fact_count: 5,
    });

    // Stable cohort: a later fact is sealed, the same intent replays the same
    // snapshot and the artifact still carries exactly the captured five facts.
    prisma.db.audit_logs.push(f78Fact(6));
    await sealPendingAuditFacts(prisma, F78_TENANT);
    const replay = await exports.createSnapshot(actor, f78ExportDto());
    expect(replay.id).toBe(snap.id);
    expect(replay.manifest_digest).toBe(snap.manifest_digest);
    const artifact = await exports.openDownload(actor, snap.id);
    const lines = await collect(artifact.body);
    expect(
      lines.filter((l) => l.type === 'fact').map((l) => l.entry.sequence),
    ).toEqual([1, 2, 3, 4, 5]);
    expect(lines[lines.length - 1]).toEqual({
      type: 'end',
      fact_count: 5,
      completeness: manifest.completeness,
    });

    // Restore: an exact copy verifies against the independently held checkpoint.
    const restored = f78Restore(prisma);
    const afterRestore = f78Services(restored, custody);
    expect(
      await afterRestore.verify.verifyLiveRange(F78_TENANT, 1, 1_000),
    ).toMatchObject({ status: 'VERIFIED' });

    // Alteration after the restore: the first altered sequence is named.
    const altered = f78Restore(prisma);
    altered.db.audit_logs.find((r) => r.sequence === 3)!.status = 'failure';
    expect(
      await f78Services(altered, custody).verify.verifyLiveRange(
        F78_TENANT,
        1,
        1_000,
      ),
    ).toMatchObject({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 3,
    });
    expect(
      altered.db.audit_verification_runs[
        altered.db.audit_verification_runs.length - 1
      ],
    ).toMatchObject({ result: 'BROKEN', break_class: 'MUTATION' });

    // Truncation: a restore to an older state lost the tail behind the checkpoint.
    const truncated = f78Restore(prisma);
    truncated.db.audit_logs = truncated.db.audit_logs.filter(
      (r) => r.sequence === null || r.sequence <= 4,
    );
    const four = truncated.db.audit_logs.find((r) => r.sequence === 4)!;
    Object.assign(truncated.db.audit_chain_heads[0], {
      last_sequence: BigInt(4),
      last_hash: four.event_hash,
    });
    const t = f78Prisma(truncated.db);
    expect(
      await f78Services(t, custody).verify.verifyLiveRange(
        F78_TENANT,
        1,
        1_000,
      ),
    ).toMatchObject({
      status: 'BROKEN',
      break_class: 'ROLLBACK',
      sequence: 5,
    });
    // Every break paged with scope, sequence and class only.
    const pages = errors.mock.calls
      .map((c) => String(c[0]))
      .filter((l) => l.includes('audit.integrity.break'));
    expect(pages.length).toBeGreaterThanOrEqual(2);
    for (const line of pages)
      expect(line).not.toMatch(/secret-payload|invoice|203\.0\.113/);
  });

  it('detects a mutated retained audit event and denies unauthorized support read and export without payload leakage', async () => {
    const errors = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const prisma = f78Prisma(f78World(4));
    const { exports, verify } = f78Services(prisma);
    const snap = await exports.createSnapshot(actor, f78ExportDto());

    // An attacker with storage access rewrites a retained, chained fact.
    prisma.db.audit_logs.find((r) => r.sequence === 2)!.changes = {
      amount: 'secret-payload-forged',
    };
    const scheduled = await verify.verifyLiveRange(
      F78_TENANT,
      1,
      4,
      'SCHEDULED',
    );
    expect(scheduled).toMatchObject({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 2,
    });
    const run =
      prisma.db.audit_verification_runs[
        prisma.db.audit_verification_runs.length - 1
      ];
    expect(run).toMatchObject({
      mode: 'SCHEDULED',
      result: 'BROKEN',
      break_class: 'MUTATION',
    });
    expect(run.alerted_at).toBeInstanceOf(Date);
    const page = String(
      errors.mock.calls.find((c) =>
        String(c[0]).includes('"alert":"PAGE"'),
      )?.[0],
    );
    expect(page).toContain('"break_sequence":2');
    expect(page).not.toMatch(/secret-payload|invoice|UPDATE/);

    // A subsequent export cannot hide it: the download re-verifies and refuses.
    const refused = await exports
      .openDownload(actor, snap.id)
      .catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(DomainException);
    const refusal = (refused as DomainException).getResponse();
    expect(refusal).toMatchObject({
      code: 'AUDIT.INTEGRITY.BREAK',
      details: { sequence: 2, class: 'MUTATION' },
    });
    expect(JSON.stringify(refusal)).not.toMatch(/secret-payload|invoice/);
    expect(
      prisma.db.audit_disclosure_receipts.some((r) => r.kind === 'DOWNLOAD'),
    ).toBe(false);

    // Unauthorized support (impersonation, no exceptional grant): the read
    // and the export are both denied with the same identity-opaque error.
    const caps = {
      holds: (roles: readonly string[], cap: string) =>
        roles.includes('admin') && cap === 'audit.export',
    };
    const supportReq = {
      user: {
        sub: '88888888-8888-4888-8888-888888888888',
        tenant_id: F78_TENANT,
        impersonationSessionId: 'imp-1',
      },
      userRoles: ['platform_admin'],
      headers: {},
    };
    const readDenied = await authorizeAuditDisclosure(prisma, caps, {
      req: supportReq,
      operation: 'READ',
      capability: null,
      targetTenantId: F78_TENANT,
      route: 'GET /settings/audit-logs',
    }).catch((e: unknown) => e);
    const exportDenied = await resolveSecurityAuditActor(
      prisma,
      caps,
      supportReq,
      {
        operation: 'EXPORT',
        capability: 'audit.export',
        requestedTenantId: F78_TENANT,
        route: 'POST /audit-logs/exports',
      },
    ).catch((e: unknown) => e);
    for (const denied of [readDenied, exportDenied]) {
      expect(denied).toBeInstanceOf(DomainException);
      expect((denied as DomainException).getStatus()).toBe(403);
    }
    const readBody = (readDenied as DomainException).getResponse();
    expect(readBody).toEqual((exportDenied as DomainException).getResponse());
    expect(readBody).toEqual({
      code: 'AUDIT.EXPORT.NOT_AUTHORIZED',
      message: 'This audit operation is not available.',
      details: null,
    });
    expect(JSON.stringify(readBody)).not.toMatch(
      new RegExp(`${F78_TENANT}|secret-payload|invoice`),
    );
    const denials = prisma.db.audit_disclosure_receipts.filter(
      (r) => r.kind === 'DENIED',
    );
    expect(denials).toHaveLength(2);
    expect(
      prisma.db.audit_disclosure_receipts.filter((r) => r.kind === 'READ'),
    ).toHaveLength(0);
    for (const d of denials)
      expect(JSON.stringify(d)).not.toMatch(/secret-payload|invoice/);
  });
});

describe('BPB-API-PROVIDER-OBSERVABILITY primitive', () => {
  const claims = {
    controllerReturned200: true,
    ciGreen: true,
    taskMarkedDone: true,
  };

  it('BP-BLUEPRINT-0414-AC-001 keeps acceptance incomplete when an authorization mutation or the artifact binding is removed from operation evidence', () => {
    expect(
      evaluateOperationEvidence(OP, passingTrace(), CURRENT),
    ).toMatchObject({ acceptance: 'accepted', reasons: [] });
    const noMutation = passingTrace().filter(
      (l) => l.evidenceKind !== 'authorization_mutation',
    );
    const withoutMutation = evaluateCompletionIgnoringClaims(
      OP,
      noMutation,
      CURRENT,
      claims,
    );
    expect(withoutMutation.acceptance).toBe('incomplete');
    expect(withoutMutation.evidence.authorization_mutation).toBe('missing');
    expect(withoutMutation.reasons).toContain(
      'evidence_missing:authorization_mutation',
    );
    const unbound = passingTrace().map((l) => ({ ...l, artifactDigest: null }));
    expect(evaluateOperationEvidence(OP, unbound, CURRENT).acceptance).toBe(
      'incomplete',
    );
    const noCurrentBinding = evaluateCompletionIgnoringClaims(
      OP,
      passingTrace(),
      null,
      claims,
    );
    expect(noCurrentBinding.acceptance).toBe('incomplete');
    expect(noCurrentBinding.reasons).toContain('artifact_binding_missing');
    expect(
      evaluateOperationEvidence(OP, passingTrace(STALE), CURRENT),
    ).toMatchObject({ acceptance: 'incomplete' });
  });

  it('BP-BLUEPRINT-0415-AC-001 refuses completion when only the production signal or only the recovery link is missing', () => {
    expect(evaluateCompletionChain(OP, passingTrace(), CURRENT)).toMatchObject({
      completion: 'complete',
      reasons: [],
    });
    for (const kind of ['signal', 'recovery'] as const) {
      const verdict = evaluateCompletionIgnoringClaims(
        OP,
        passingTrace().filter((l) => l.linkKind !== kind),
        CURRENT,
        claims,
      );
      expect(verdict.completion).toBe('incomplete');
      expect(verdict.acceptance).toBe('accepted');
      expect(verdict.links[kind]).toBe('missing');
      expect(verdict.reasons).toEqual([`chain_missing:${kind}`]);
    }
  });
});
