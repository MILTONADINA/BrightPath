import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsService } from './assignments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AssignmentsController', () => {
  let controller: AssignmentsController;

  const mockAssignmentsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    publish: jest.fn(),
    close: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentsController],
      providers: [
        { provide: AssignmentsService, useValue: mockAssignmentsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssignmentsController>(AssignmentsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.findAll).toBeDefined();
    expect(controller.findOne).toBeDefined();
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
      expect(mockAssignmentsService.create).toHaveBeenCalledWith({ title: 'HW 1' }, 't1', 'u1');
      expect(result).toEqual({ id: 'asgn-1' });
    });
  });

  describe('findAll', () => {
    it('should delegate with all filters', async () => {
      mockAssignmentsService.findAll.mockResolvedValue([]);
      await controller.findAll('course1', 'c1', 'term1', 'published', req);
      expect(mockAssignmentsService.findAll).toHaveBeenCalledWith('t1', 'course1', 'c1', 'term1', 'published');
    });
  });

  describe('findOne', () => {
    it('should return single assignment', async () => {
      mockAssignmentsService.findOne.mockResolvedValue({ id: 'asgn-1' });
      const result = await controller.findOne('asgn-1', req);
      expect(result).toEqual({ id: 'asgn-1' });
    });
  });

  describe('update', () => {
    it('should update assignment', async () => {
      mockAssignmentsService.update.mockResolvedValue({ id: 'asgn-1', title: 'Updated' });
      const result = await controller.update('asgn-1', { title: 'Updated' } as any, req);
      expect(result.title).toBe('Updated');
    });
  });

  describe('publish', () => {
    it('should publish assignment', async () => {
      mockAssignmentsService.publish.mockResolvedValue({ id: 'asgn-1', status: 'published' });
      const result = await controller.publish('asgn-1', req);
      expect(result.status).toBe('published');
    });
  });

  describe('close', () => {
    it('should close assignment', async () => {
      mockAssignmentsService.close.mockResolvedValue({ id: 'asgn-1', status: 'closed' });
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
});
