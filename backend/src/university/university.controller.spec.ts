import { Test, TestingModule } from '@nestjs/testing';
import { UniversityController } from './university.controller';
import { UniversityService } from './university.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('UniversityController', () => {
  let controller: UniversityController;

  const mockUniversityService = {
    getVCStats: jest.fn(),
    getFaculties: jest.fn(),
    getFacultyById: jest.fn(),
    createFaculty: jest.fn(),
    updateFaculty: jest.fn(),
    deleteFaculty: jest.fn(),
    getPotentialDeans: jest.fn(),
    getDepartments: jest.fn(),
    getDepartmentById: jest.fn(),
    createDepartment: jest.fn(),
    updateDepartment: jest.fn(),
    deleteDepartment: jest.fn(),
    getFacultiesSimple: jest.fn(),
    getVCAnnouncements: jest.fn(),
    getDeanStats: jest.fn(),
    getDeanDepartments: jest.fn(),
    getDeanCourseSections: jest.fn(),
    getLecturerStats: jest.fn(),
    getLecturerCourses: jest.fn(),
    getRegistrarStats: jest.fn(),
    getRecentStudents: jest.fn(),
    getTranscriptRequests: jest.fn(),
    getDVCStats: jest.fn(),
    getDVCFaculties: jest.fn(),
    getResearchProjects: jest.fn(),
    getThesisSubmissions: jest.fn(),
    getDeptChairStats: jest.fn(),
    getDeptCourses: jest.fn(),
    getDeptStaff: jest.fn(),
  };

  const mockReq = (overrides: Partial<{ tenant_id: string; sub: string }> = {}) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UniversityController],
      providers: [
        { provide: UniversityService, useValue: mockUniversityService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UniversityController>(UniversityController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== VC Dashboard ==========
  describe('getVCStats', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getVCStats.mockResolvedValue({ totalStudents: 100 });
      const result = await controller.getVCStats(mockReq());
      expect(mockUniversityService.getVCStats).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ totalStudents: 100 });
    });

    it('should default tenant_id to empty string when missing', async () => {
      const req = { user: {} } as unknown as Request;
      await controller.getVCStats(req);
      expect(mockUniversityService.getVCStats).toHaveBeenCalledWith('');
    });
  });

  // ========== Faculty CRUD ==========
  describe('getFaculties', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getFaculties.mockResolvedValue([{ id: 'f1' }]);
      const result = await controller.getFaculties(mockReq());
      expect(mockUniversityService.getFaculties).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([{ id: 'f1' }]);
    });
  });

  describe('getFacultyById', () => {
    it('should call service with tenant_id and id', async () => {
      mockUniversityService.getFacultyById.mockResolvedValue({ id: 'f1', name: 'Engineering' });
      const result = await controller.getFacultyById(mockReq(), 'f1');
      expect(mockUniversityService.getFacultyById).toHaveBeenCalledWith('tenant-1', 'f1');
      expect(result).toEqual({ id: 'f1', name: 'Engineering' });
    });
  });

  describe('createFaculty', () => {
    it('should call service with tenant_id and data', async () => {
      const data = { name: 'Science', code: 'SCI' } as any;
      mockUniversityService.createFaculty.mockResolvedValue({ id: 'f2', ...data });
      const result = await controller.createFaculty(mockReq(), data);
      expect(mockUniversityService.createFaculty).toHaveBeenCalledWith('tenant-1', data);
      expect(result).toEqual({ id: 'f2', name: 'Science', code: 'SCI' });
    });
  });

  describe('updateFaculty', () => {
    it('should call service with tenant_id, id, and data', async () => {
      const data = { name: 'Updated Faculty' } as any;
      mockUniversityService.updateFaculty.mockResolvedValue({ id: 'f1', ...data });
      const result = await controller.updateFaculty(mockReq(), 'f1', data);
      expect(mockUniversityService.updateFaculty).toHaveBeenCalledWith('tenant-1', 'f1', data);
      expect(result).toEqual({ id: 'f1', name: 'Updated Faculty' });
    });
  });

  describe('deleteFaculty', () => {
    it('should call service with tenant_id and id', async () => {
      mockUniversityService.deleteFaculty.mockResolvedValue({ success: true });
      const result = await controller.deleteFaculty(mockReq(), 'f1');
      expect(mockUniversityService.deleteFaculty).toHaveBeenCalledWith('tenant-1', 'f1');
      expect(result).toEqual({ success: true });
    });
  });

  describe('getPotentialDeans', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getPotentialDeans.mockResolvedValue([{ id: 'u1', name: 'Dr. Smith' }]);
      const result = await controller.getPotentialDeans(mockReq());
      expect(mockUniversityService.getPotentialDeans).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([{ id: 'u1', name: 'Dr. Smith' }]);
    });
  });

  // ========== Department CRUD ==========
  describe('getDepartments', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDepartments.mockResolvedValue([{ id: 'd1' }]);
      const result = await controller.getDepartments(mockReq());
      expect(mockUniversityService.getDepartments).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([{ id: 'd1' }]);
    });
  });

  describe('getDepartmentById', () => {
    it('should call service with tenant_id and id', async () => {
      mockUniversityService.getDepartmentById.mockResolvedValue({ id: 'd1', name: 'CS' });
      const result = await controller.getDepartmentById(mockReq(), 'd1');
      expect(mockUniversityService.getDepartmentById).toHaveBeenCalledWith('tenant-1', 'd1');
      expect(result).toEqual({ id: 'd1', name: 'CS' });
    });
  });

  describe('createDepartment', () => {
    it('should call service with tenant_id and data', async () => {
      const data = { name: 'Computer Science', code: 'CS', faculty_id: 'f1' } as any;
      mockUniversityService.createDepartment.mockResolvedValue({ id: 'd2', ...data });
      const result = await controller.createDepartment(mockReq(), data);
      expect(mockUniversityService.createDepartment).toHaveBeenCalledWith('tenant-1', data);
      expect(result).toEqual({ id: 'd2', ...data });
    });
  });

  describe('updateDepartment', () => {
    it('should call service with tenant_id, id, and data', async () => {
      const data = { name: 'Updated Dept' } as any;
      mockUniversityService.updateDepartment.mockResolvedValue({ id: 'd1', ...data });
      const result = await controller.updateDepartment(mockReq(), 'd1', data);
      expect(mockUniversityService.updateDepartment).toHaveBeenCalledWith('tenant-1', 'd1', data);
      expect(result).toEqual({ id: 'd1', name: 'Updated Dept' });
    });
  });

  describe('deleteDepartment', () => {
    it('should call service with tenant_id and id', async () => {
      mockUniversityService.deleteDepartment.mockResolvedValue({ success: true });
      const result = await controller.deleteDepartment(mockReq(), 'd1');
      expect(mockUniversityService.deleteDepartment).toHaveBeenCalledWith('tenant-1', 'd1');
      expect(result).toEqual({ success: true });
    });
  });

  describe('getFacultiesSimple', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getFacultiesSimple.mockResolvedValue([{ id: 'f1', name: 'Eng' }]);
      const result = await controller.getFacultiesSimple(mockReq());
      expect(mockUniversityService.getFacultiesSimple).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([{ id: 'f1', name: 'Eng' }]);
    });
  });

  // ========== VC Announcements ==========
  describe('getVCAnnouncements', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getVCAnnouncements.mockResolvedValue([]);
      const result = await controller.getVCAnnouncements(mockReq());
      expect(mockUniversityService.getVCAnnouncements).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ========== Dean Dashboard ==========
  describe('getDeanStats', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeanStats.mockResolvedValue({ totalDepts: 5 });
      const result = await controller.getDeanStats(mockReq());
      expect(mockUniversityService.getDeanStats).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ totalDepts: 5 });
    });
  });

  describe('getDeanDepartments', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeanDepartments.mockResolvedValue([]);
      const result = await controller.getDeanDepartments(mockReq());
      expect(mockUniversityService.getDeanDepartments).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getDeanCourseSections', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeanCourseSections.mockResolvedValue([]);
      const result = await controller.getDeanCourseSections(mockReq());
      expect(mockUniversityService.getDeanCourseSections).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ========== Lecturer Dashboard ==========
  describe('getLecturerStats', () => {
    it('should call service with tenant_id and user sub', async () => {
      mockUniversityService.getLecturerStats.mockResolvedValue({ totalCourses: 3 });
      const result = await controller.getLecturerStats(mockReq());
      expect(mockUniversityService.getLecturerStats).toHaveBeenCalledWith('tenant-1', 'user-1');
      expect(result).toEqual({ totalCourses: 3 });
    });

    it('should default sub to empty string when missing', async () => {
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      await controller.getLecturerStats(req);
      expect(mockUniversityService.getLecturerStats).toHaveBeenCalledWith('tenant-1', '');
    });
  });

  describe('getLecturerCourses', () => {
    it('should call service with tenant_id and user sub', async () => {
      mockUniversityService.getLecturerCourses.mockResolvedValue([]);
      const result = await controller.getLecturerCourses(mockReq());
      expect(mockUniversityService.getLecturerCourses).toHaveBeenCalledWith('tenant-1', 'user-1');
      expect(result).toEqual([]);
    });
  });

  // ========== Registrar Dashboard ==========
  describe('getRegistrarStats', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getRegistrarStats.mockResolvedValue({ pendingTranscripts: 10 });
      const result = await controller.getRegistrarStats(mockReq());
      expect(mockUniversityService.getRegistrarStats).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ pendingTranscripts: 10 });
    });
  });

  describe('getRecentStudents', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getRecentStudents.mockResolvedValue([]);
      const result = await controller.getRecentStudents(mockReq());
      expect(mockUniversityService.getRecentStudents).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getTranscriptRequests', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getTranscriptRequests.mockResolvedValue([]);
      const result = await controller.getTranscriptRequests(mockReq());
      expect(mockUniversityService.getTranscriptRequests).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ========== DVC Dashboard ==========
  describe('getDVCStats', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDVCStats.mockResolvedValue({ researchGrants: 5 });
      const result = await controller.getDVCStats(mockReq());
      expect(mockUniversityService.getDVCStats).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ researchGrants: 5 });
    });
  });

  describe('getDVCFaculties', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDVCFaculties.mockResolvedValue([]);
      const result = await controller.getDVCFaculties(mockReq());
      expect(mockUniversityService.getDVCFaculties).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getResearchProjects', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getResearchProjects.mockResolvedValue([]);
      const result = await controller.getResearchProjects(mockReq());
      expect(mockUniversityService.getResearchProjects).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getThesisSubmissions', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getThesisSubmissions.mockResolvedValue([]);
      const result = await controller.getThesisSubmissions(mockReq());
      expect(mockUniversityService.getThesisSubmissions).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ========== Dept Chair Dashboard ==========
  describe('getDeptChairStats', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeptChairStats.mockResolvedValue({ totalCourses: 12 });
      const result = await controller.getDeptChairStats(mockReq());
      expect(mockUniversityService.getDeptChairStats).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ totalCourses: 12 });
    });
  });

  describe('getDeptCourses', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeptCourses.mockResolvedValue([]);
      const result = await controller.getDeptCourses(mockReq());
      expect(mockUniversityService.getDeptCourses).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getDeptStaff', () => {
    it('should call service with tenant_id', async () => {
      mockUniversityService.getDeptStaff.mockResolvedValue([]);
      const result = await controller.getDeptStaff(mockReq());
      expect(mockUniversityService.getDeptStaff).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ========== Error propagation ==========
  describe('error propagation', () => {
    it('should propagate service errors from getFacultyById', async () => {
      mockUniversityService.getFacultyById.mockRejectedValue(new Error('Not found'));
      await expect(controller.getFacultyById(mockReq(), 'bad-id')).rejects.toThrow('Not found');
    });

    it('should propagate service errors from createFaculty', async () => {
      mockUniversityService.createFaculty.mockRejectedValue(new Error('Duplicate'));
      await expect(controller.createFaculty(mockReq(), {} as any)).rejects.toThrow('Duplicate');
    });

    it('should propagate service errors from deleteDepartment', async () => {
      mockUniversityService.deleteDepartment.mockRejectedValue(new Error('Has references'));
      await expect(controller.deleteDepartment(mockReq(), 'd1')).rejects.toThrow('Has references');
    });
  });
});
