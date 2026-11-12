import { InternalServerErrorException, Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService, type AuditLogParams } from './audit.service';
import { PrismaService } from '../prisma/prisma.service';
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

  it('should be defined', () => {
    expect(service).toBeDefined();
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
  // findAll
  // =========================================================================

  describe('findAll', () => {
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

      const result = await service.findAll({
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

      const result = await service.findAll({ tenantId: 'tenant-1' });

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

      const result = await service.findAll({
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

      await service.findAll({ tenantId: 'tenant-1', resourceType: 'student' });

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

      await service.findAll({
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

      await service.findAll({ tenantId: 'tenant-1', userId: 'user-1' });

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

      await service.findAll({ tenantId: 'tenant-1' });

      expect(mockPrismaService.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
      );
    });

    it('should calculate correct skip for page 3', async () => {
      mockPrismaService.audit_logs.findMany.mockResolvedValue([]);
      mockPrismaService.audit_logs.count.mockResolvedValue(0);

      await service.findAll({ tenantId: 'tenant-1', page: 3, limit: 20 });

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
      service['prisma'].audit_logs = {
        create: jest.fn().mockRejectedValue(new Error('fail')),
      };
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

describe('BPB-API-PROVIDER-OBSERVABILITY primitive', () => {
  const claims = {
    controllerReturned200: true,
    ciGreen: true,
    taskMarkedDone: true,
  };

  it('BP-BLUEPRINT-0414-AC-001 keeps acceptance incomplete when an authorization mutation or the artifact binding is removed from operation evidence', () => {
    expect(evaluateOperationEvidence(OP, passingTrace(), CURRENT)).toMatchObject(
      { acceptance: 'accepted', reasons: [] },
    );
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
    expect(evaluateOperationEvidence(OP, passingTrace(STALE), CURRENT)).toMatchObject(
      { acceptance: 'incomplete' },
    );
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
