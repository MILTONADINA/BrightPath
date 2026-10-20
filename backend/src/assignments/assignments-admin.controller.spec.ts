import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ASSIGNMENT_MANAGER_ROLES } from './assignment-route-roles';
import { AssignmentsAdminController } from './assignments-admin.controller';
import { AssignmentsService } from './assignments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AssignmentsAdminController', () => {
  let controller: AssignmentsAdminController;

  const mockAssignmentsService = {
    create: jest.fn(),
    update: jest.fn(),
    publish: jest.fn(),
    close: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentsAdminController],
      providers: [
        { provide: AssignmentsService, useValue: mockAssignmentsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssignmentsAdminController>(
      AssignmentsAdminController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.create).toBeDefined();
  });

  it('should have PATCH methods', () => {
    expect(controller.update).toBeDefined();
    expect(controller.publish).toBeDefined();
    expect(controller.close).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.remove).toBeDefined();
  });

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  describe('create', () => {
    it('should delegate with tenant and user', async () => {
      mockAssignmentsService.create.mockResolvedValue({ id: 'asgn-1' });
      const result = await controller.create({ title: 'HW 1' } as any, req);
      expect(mockAssignmentsService.create).toHaveBeenCalledWith(
        { title: 'HW 1' },
        't1',
        'u1',
        [],
      );
      expect(result).toEqual({ id: 'asgn-1' });
    });
  });

  describe('update', () => {
    it('should update assignment', async () => {
      mockAssignmentsService.update.mockResolvedValue({
        id: 'asgn-1',
        title: 'Updated',
      });
      const result = await controller.update(
        'asgn-1',
        { title: 'Updated' } as any,
        req,
      );
      expect(result.title).toBe('Updated');
    });
  });

  describe('publish', () => {
    it('should publish assignment', async () => {
      mockAssignmentsService.publish.mockResolvedValue({
        id: 'asgn-1',
        status: 'published',
      });
      const result = await controller.publish('asgn-1', req);
      expect(result.status).toBe('published');
    });
  });

  describe('close', () => {
    it('should close assignment', async () => {
      mockAssignmentsService.close.mockResolvedValue({
        id: 'asgn-1',
        status: 'closed',
      });
      const result = await controller.close('asgn-1', req);
      expect(result.status).toBe('closed');
    });
  });

  describe('remove', () => {
    it('should delete assignment', async () => {
      mockAssignmentsService.remove.mockResolvedValue({ count: 1 });
      const result = await controller.remove('asgn-1', req);
      expect(result).toEqual({ count: 1 });
    });
  });

  // ========== FAIL-CLOSED PRINCIPAL (clause id pending reservation) ==========

  const ID = '00000000-0000-0000-0000-000000000001';
  const noTenant: any = { user: { sub: 'u1', tenant_id: '' } };
  const noSub: any = { user: { sub: '', tenant_id: 't1' } };
  const calls: Array<[string, (r: any) => unknown, jest.Mock]> = [
    [
      'create',
      (r) => controller.create({} as any, r),
      mockAssignmentsService.create,
    ],
    [
      'update',
      (r) => controller.update(ID, {} as any, r),
      mockAssignmentsService.update,
    ],
    [
      'publish',
      (r) => controller.publish(ID, r),
      mockAssignmentsService.publish,
    ],
    ['close', (r) => controller.close(ID, r), mockAssignmentsService.close],
    ['remove', (r) => controller.remove(ID, r), mockAssignmentsService.remove],
  ];

  describe.each(calls)(
    '%s rejects an unauthenticated principal',
    (_n, call, svc) => {
      it('user absent', () => {
        expect(() => call({})).toThrow(UnauthorizedException);
        expect(svc).not.toHaveBeenCalled();
      });
      it('empty tenant', () => {
        expect(() => call(noTenant)).toThrow(UnauthorizedException);
        expect(svc).not.toHaveBeenCalled();
      });
      it('empty subject', () => {
        expect(() => call(noSub)).toThrow(UnauthorizedException);
        expect(svc).not.toHaveBeenCalled();
      });
    },
  );

  // ========== ROLE METADATA (INV-VERIFY-003) ==========

  describe('@Roles metadata on mutating routes', () => {
    const reflector = new Reflector();
    it.each(['create', 'update', 'publish', 'close', 'remove'] as const)(
      '%s is restricted to ASSIGNMENT_MANAGER_ROLES',
      (name) => {
        const roles = reflector.get<string[]>(
          ROLES_KEY,
          AssignmentsAdminController.prototype[name],
        );
        expect(roles).toEqual([...ASSIGNMENT_MANAGER_ROLES]);
        expect(roles).not.toContain(UserRole.STUDENT);
        expect(roles).not.toContain(UserRole.PARENT);
        // Preservation (INV-SEC-003): legitimate managers are still admitted.
        expect(roles).toEqual(
          expect.arrayContaining([
            UserRole.TEACHER,
            UserRole.HOD,
            UserRole.ADMIN,
            UserRole.SCHOOL_ADMIN,
            UserRole.PRINCIPAL,
          ]),
        );
      },
    );
  });
});
