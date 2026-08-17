import { Test, TestingModule } from '@nestjs/testing';
import { PlatformPoliciesService } from './platform-policies.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Direct unit coverage for PlatformPoliciesService.
 *
 * Everything here is about the org-derivation guard: the caller's organization
 * is resolved from their JWT tenant, and a caller whose tenant resolves to NO
 * organization (missing tenant claim, or a tenant with no organizations row)
 * must not be able to read, create, mutate, or delete policy templates. Those
 * are the paths platform.service.spec.ts never exercises, and they are exactly
 * the paths that would leak or orphan rows if the guard regressed.
 *
 * Prisma runs as service_role and BYPASSES RLS, so the explicit
 * `organization_id` in every where clause is the only isolation there is —
 * these tests assert it is present rather than just that a call happened.
 */
describe('PlatformPoliciesService', () => {
  let service: PlatformPoliciesService;
  let prisma: {
    organizations: { findFirst: jest.Mock };
    policy_templates: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      deleteMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      organizations: { findFirst: jest.fn() },
      policy_templates: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformPoliciesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(PlatformPoliciesService);
  });

  // ==========================================================================
  // orgIdForTenant — the empty-tenant short circuit (never hit by the
  // PlatformService spec, which always passes a tenant id)
  // ==========================================================================
  describe('missing tenant claim', () => {
    it('getPolicies returns [] for an empty tenant WITHOUT querying the DB', async () => {
      // The controller passes `req.user?.tenant_id ?? ''`, so a token with no
      // tenant claim arrives here as ''. That must never turn into an
      // unscoped organizations lookup.
      const result = await service.getPolicies('');

      expect(result).toEqual([]);
      expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(prisma.policy_templates.findMany).not.toHaveBeenCalled();
    });

    it('createPolicy refuses an empty tenant and writes nothing', async () => {
      const result = await service.createPolicy('', 'user-1', {
        template_type: 'attendance',
        name: 'Attendance Policy',
        description: 'desc',
        template_data: {},
      });

      expect(result).toEqual({ error: 'Organization not found for tenant' });
      expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(prisma.policy_templates.create).not.toHaveBeenCalled();
    });

    it('updatePolicy refuses an empty tenant and mutates nothing', async () => {
      const result = await service.updatePolicy('pt-1', '', { name: 'New' });

      expect(result).toEqual({ error: 'Policy not found' });
      expect(prisma.policy_templates.findFirst).not.toHaveBeenCalled();
      expect(prisma.policy_templates.update).not.toHaveBeenCalled();
    });

    it('deletePolicy refuses an empty tenant and deletes nothing', async () => {
      const result = await service.deletePolicy('pt-1', '');

      expect(result).toEqual({ error: 'Policy not found' });
      expect(prisma.policy_templates.deleteMany).not.toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // orgIdForTenant — tenant exists but resolves to no organization row
  // ==========================================================================
  describe('tenant with no organization row', () => {
    beforeEach(() => {
      prisma.organizations.findFirst.mockResolvedValue(null);
    });

    it('createPolicy returns the org error and does NOT create an orphan row', async () => {
      const result = await service.createPolicy('tenant-1', 'user-1', {
        // A body-supplied organization_id must not rescue the call.
        organization_id: 'victim-org',
        template_type: 'grading',
        name: 'Grading Policy',
        description: 'desc',
        template_data: { pass_mark: 50 },
      });

      expect(result).toEqual({ error: 'Organization not found for tenant' });
      expect(prisma.policy_templates.create).not.toHaveBeenCalled();
      // The tenant lookup itself is scoped by the JWT tenant, never the body.
      expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        select: { id: true },
      });
    });

    it('updatePolicy reports not-found before it ever looks the policy up', async () => {
      const result = await service.updatePolicy('pt-1', 'tenant-1', {
        name: 'Renamed',
      });

      expect(result).toEqual({ error: 'Policy not found' });
      // No org → no lookup at all, so an id from another org can't be probed.
      expect(prisma.policy_templates.findFirst).not.toHaveBeenCalled();
      expect(prisma.policy_templates.update).not.toHaveBeenCalled();
    });

    it('deletePolicy reports not-found and issues no deleteMany', async () => {
      const result = await service.deletePolicy('pt-1', 'tenant-1');

      expect(result).toEqual({ error: 'Policy not found' });
      // An unscoped deleteMany({ where: { id } }) here would delete another
      // org's policy — assert the query never runs.
      expect(prisma.policy_templates.deleteMany).not.toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // Happy paths — assert the tenant scoping that is the only isolation
  // ==========================================================================
  describe('with a resolvable organization', () => {
    beforeEach(() => {
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    });

    it('getPolicies scopes the read to the caller org and caps the page', async () => {
      prisma.policy_templates.findMany.mockResolvedValue([{ id: 'pt-1' }]);

      const result = await service.getPolicies('tenant-1');

      expect(result).toEqual([{ id: 'pt-1' }]);
      expect(prisma.policy_templates.findMany).toHaveBeenCalledWith({
        where: { organization_id: 'org-1' },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });

    it('createPolicy ignores a body-supplied organization_id and uses the JWT org', async () => {
      prisma.policy_templates.create.mockResolvedValue({ id: 'pt-new' });

      const result = await service.createPolicy('tenant-1', 'user-9', {
        organization_id: 'other-org', // hostile input
        template_type: 'attendance',
        name: 'Attendance Policy',
        description: 'Must attend 80%',
        template_data: { min_attendance: 80 },
      });

      expect(result).toEqual({ id: 'pt-new' });
      expect(prisma.policy_templates.create).toHaveBeenCalledWith({
        data: {
          organization_id: 'org-1',
          policy_type: 'attendance',
          policy_key: 'Attendance Policy',
          policy_value: {
            name: 'Attendance Policy',
            description: 'Must attend 80%',
            min_attendance: 80,
            created_by: 'user-9',
          },
          is_active: true,
        },
      });
    });

    it('updatePolicy writes by the org-verified row id and stamps updated_at', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-02-03T04:05:06.000Z'));
      try {
        prisma.policy_templates.findFirst.mockResolvedValue({
          id: 'pt-1',
          policy_key: 'Old Name',
          policy_value: { name: 'Old Name', description: 'Old desc' },
        });
        prisma.policy_templates.update.mockResolvedValue({ id: 'pt-1' });

        await service.updatePolicy('pt-1', 'tenant-1', { name: 'New Name' });

        expect(prisma.policy_templates.findFirst).toHaveBeenCalledWith({
          where: { id: 'pt-1', organization_id: 'org-1' },
        });
        expect(prisma.policy_templates.update).toHaveBeenCalledWith({
          where: { id: 'pt-1' },
          data: {
            policy_key: 'New Name',
            policy_value: {
              name: 'New Name',
              description: 'Old desc',
            },
            updated_at: new Date('2026-02-03T04:05:06.000Z'),
          },
        });
      } finally {
        jest.useRealTimers();
      }
    });

    it('updatePolicy rejects an id outside the caller org without mutating it', async () => {
      // The org-scoped findFirst returns nothing for a foreign id, so the
      // update must be abandoned — this is the IDOR guard on PATCH.
      prisma.policy_templates.findFirst.mockResolvedValue(null);

      const result = await service.updatePolicy('foreign-pt', 'tenant-1', {
        name: 'Hijacked',
      });

      expect(result).toEqual({ error: 'Policy not found' });
      expect(prisma.policy_templates.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-pt', organization_id: 'org-1' },
      });
      expect(prisma.policy_templates.update).not.toHaveBeenCalled();
    });

    it('updatePolicy tolerates a null policy_value column', async () => {
      // policy_value is nullable in schema.prisma; a null must not blow up the
      // spread and must not erase the caller-supplied name.
      prisma.policy_templates.findFirst.mockResolvedValue({
        id: 'pt-1',
        policy_key: 'Old Name',
        policy_value: null,
      });
      prisma.policy_templates.update.mockResolvedValue({ id: 'pt-1' });

      await service.updatePolicy('pt-1', 'tenant-1', {
        name: 'New Name',
        description: 'New desc',
      });

      const arg = prisma.policy_templates.update.mock.calls[0][0] as {
        data: { policy_key: string; policy_value: Record<string, unknown> };
      };
      expect(arg.data.policy_key).toBe('New Name');
      expect(arg.data.policy_value).toEqual({
        name: 'New Name',
        description: 'New desc',
      });
    });

    it('updatePolicy falls back to "" (not undefined) when the stored policy_value has no name/description', async () => {
      // Legacy rows created outside createPolicy carry arbitrary JSON. An
      // empty PATCH must leave strings, not the literal "undefined", in the
      // JSON column the portal renders.
      prisma.policy_templates.findFirst.mockResolvedValue({
        id: 'pt-legacy',
        policy_key: 'legacy-key',
        policy_value: { some_other_field: 7 },
      });
      prisma.policy_templates.update.mockResolvedValue({ id: 'pt-legacy' });

      await service.updatePolicy('pt-legacy', 'tenant-1', {});

      const arg = prisma.policy_templates.update.mock.calls[0][0] as {
        where: { id: string };
        data: {
          policy_key: string;
          policy_value: Record<string, unknown>;
        };
      };
      expect(arg.where).toEqual({ id: 'pt-legacy' });
      expect(arg.data.policy_key).toBe('legacy-key');
      expect(arg.data.policy_value.name).toBe('');
      expect(arg.data.policy_value.description).toBe('');
      // Unknown existing keys survive the merge.
      expect(arg.data.policy_value.some_other_field).toBe(7);
    });

    it('deletePolicy scopes the delete to the caller org', async () => {
      prisma.policy_templates.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deletePolicy('pt-1', 'tenant-1');

      expect(result).toEqual({ success: true });
      expect(prisma.policy_templates.deleteMany).toHaveBeenCalledWith({
        where: { id: 'pt-1', organization_id: 'org-1' },
      });
    });

    it('deletePolicy reports not-found when the id belongs to another org (0 rows)', async () => {
      prisma.policy_templates.deleteMany.mockResolvedValue({ count: 0 });

      const result = await service.deletePolicy('foreign-pt', 'tenant-1');

      expect(result).toEqual({ error: 'Policy not found' });
    });
  });

  // ==========================================================================
  // A rejected query must stay distinct from an empty result
  // ==========================================================================
  describe('database failure', () => {
    it('getPolicies propagates a rejected org lookup instead of returning []', async () => {
      prisma.organizations.findFirst.mockRejectedValue(
        new Error('connection reset'),
      );

      await expect(service.getPolicies('tenant-1')).rejects.toThrow(
        'connection reset',
      );
    });

    it('deletePolicy propagates a rejected delete instead of claiming success', async () => {
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
      prisma.policy_templates.deleteMany.mockRejectedValue(
        new Error('deadlock detected'),
      );

      await expect(service.deletePolicy('pt-1', 'tenant-1')).rejects.toThrow(
        'deadlock detected',
      );
    });
  });
});
