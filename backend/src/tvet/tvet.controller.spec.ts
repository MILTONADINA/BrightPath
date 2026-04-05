import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { TvetController } from './tvet.controller';
import { TvetService } from './tvet.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('TvetController', () => {
  let controller: TvetController;

  const mockTvetService = {
    createCompetencyUnit: jest.fn(),
    findAllCompetencyUnits: jest.fn(),
    findCompetencyUnitById: jest.fn(),
    updateCompetencyUnit: jest.fn(),
    deleteCompetencyUnit: jest.fn(),
    createCompetencyAssessment: jest.fn(),
    findCompetencyAssessments: jest.fn(),
    updateCompetencyAssessment: jest.fn(),
    deleteCompetencyAssessment: jest.fn(),
    createAttachment: jest.fn(),
    findAttachments: jest.fn(),
    findAttachmentById: jest.fn(),
    updateAttachment: jest.fn(),
    approveAttachment: jest.fn(),
    startAttachment: jest.fn(),
    completeAttachment: jest.fn(),
    gradeAttachment: jest.fn(),
    addLogbookEntry: jest.fn(),
    findLogbookEntries: jest.fn(),
    updateLogbookEntry: jest.fn(),
    approveLogbookEntry: jest.fn(),
    getStudentCompetencyProgress: jest.fn(),
    getTvetStats: jest.fn(),
    getPrincipalStats: jest.fn(),
    getLiaisonStats: jest.fn(),
    getHodStats: jest.fn(),
    getWorkshopStats: jest.fn(),
    getCompetencyPassRates: jest.fn(),
    getInstructorAssignedUnits: jest.fn(),
    getPendingAssessmentsCount: jest.fn(),
    getInstructorTraineeCount: jest.fn(),
    getPendingLogbooksCount: jest.fn(),
    getTrades: jest.fn(),
    getTradeById: jest.fn(),
    createTrade: jest.fn(),
    updateTrade: jest.fn(),
    deleteTrade: jest.fn(),
    getPartners: jest.fn(),
    getPartnerById: jest.fn(),
    createPartner: jest.fn(),
    updatePartner: jest.fn(),
    deletePartner: jest.fn(),
  };

  const mockReq = (overrides: Partial<{ tenant_id: string; sub: string }> = {}) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetController],
      providers: [
        { provide: TvetService, useValue: mockTvetService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TvetController>(TvetController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== COMPETENCY UNITS ==========
  describe('createCompetencyUnit', () => {
    it('should call service with tenant_id merged', () => {
      const dto = { title: 'Unit 1', code: 'CU001' } as any;
      controller.createCompetencyUnit(dto, mockReq());
      expect(mockTvetService.createCompetencyUnit).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Unit 1', code: 'CU001', tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createCompetencyUnit({} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findAllCompetencyUnits', () => {
    it('should call service with tenant_id and query', () => {
      const query = { programId: 'p1' } as any;
      controller.findAllCompetencyUnits(mockReq(), query);
      expect(mockTvetService.findAllCompetencyUnits).toHaveBeenCalledWith('tenant-1', query);
    });
  });

  describe('findCompetencyUnit', () => {
    it('should call service with id and tenant_id', () => {
      controller.findCompetencyUnit('cu1', mockReq());
      expect(mockTvetService.findCompetencyUnitById).toHaveBeenCalledWith('cu1', 'tenant-1');
    });
  });

  describe('updateCompetencyUnit', () => {
    it('should call service with id, tenant_id, and dto', () => {
      const dto = { title: 'Updated' } as any;
      controller.updateCompetencyUnit('cu1', dto, mockReq());
      expect(mockTvetService.updateCompetencyUnit).toHaveBeenCalledWith('cu1', 'tenant-1', expect.anything());
    });
  });

  describe('deleteCompetencyUnit', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteCompetencyUnit('cu1', mockReq());
      expect(mockTvetService.deleteCompetencyUnit).toHaveBeenCalledWith('cu1', 'tenant-1');
    });
  });

  // ========== COMPETENCY ASSESSMENTS ==========
  describe('createAssessment', () => {
    it('should call service with tenant_id and assessor_id merged', () => {
      const dto = { student_id: 's1', unit_id: 'cu1' } as any;
      controller.createAssessment(dto, mockReq());
      expect(mockTvetService.createCompetencyAssessment).toHaveBeenCalledWith(
        expect.objectContaining({ student_id: 's1', tenant_id: 'tenant-1', assessor_id: 'user-1' }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createAssessment({} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findAssessments', () => {
    it('should call service with tenant_id and parsed date filters', () => {
      const query = { studentId: 's1', fromDate: '2024-01-01', toDate: '2024-12-31' } as any;
      controller.findAssessments(mockReq(), query);
      expect(mockTvetService.findCompetencyAssessments).toHaveBeenCalledWith('tenant-1', {
        studentId: 's1',
        fromDate: new Date('2024-01-01'),
        toDate: new Date('2024-12-31'),
      });
    });

    it('should pass undefined dates when not provided', () => {
      const query = {} as any;
      controller.findAssessments(mockReq(), query);
      expect(mockTvetService.findCompetencyAssessments).toHaveBeenCalledWith('tenant-1', {
        fromDate: undefined,
        toDate: undefined,
      });
    });
  });

  describe('updateAssessment', () => {
    it('should call service with id, dto, and tenant_id', () => {
      const dto = { result: 'competent' } as any;
      controller.updateAssessment('a1', dto, mockReq());
      expect(mockTvetService.updateCompetencyAssessment).toHaveBeenCalledWith('a1', expect.anything(), 'tenant-1');
    });
  });

  describe('deleteAssessment', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteAssessment('a1', mockReq());
      expect(mockTvetService.deleteCompetencyAssessment).toHaveBeenCalledWith('a1', 'tenant-1');
    });
  });

  // ========== INDUSTRY ATTACHMENTS ==========
  describe('createAttachment', () => {
    it('should call service with tenant_id merged', () => {
      const dto = { student_id: 's1', partner_id: 'p1' } as any;
      controller.createAttachment(dto, mockReq());
      expect(mockTvetService.createAttachment).toHaveBeenCalledWith(
        expect.objectContaining({ student_id: 's1', tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createAttachment({} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findAttachments', () => {
    it('should call service with tenant_id and parsed boolean filters', () => {
      const query = { upcoming: 'true', ongoing: 'true' } as any;
      controller.findAttachments(mockReq(), query);
      expect(mockTvetService.findAttachments).toHaveBeenCalledWith('tenant-1', {
        upcoming: true,
        ongoing: true,
      });
    });

    it('should parse false strings for boolean filters', () => {
      const query = { upcoming: 'false', ongoing: 'false' } as any;
      controller.findAttachments(mockReq(), query);
      expect(mockTvetService.findAttachments).toHaveBeenCalledWith('tenant-1', {
        upcoming: false,
        ongoing: false,
      });
    });
  });

  describe('findAttachment', () => {
    it('should call service with id and tenant_id', () => {
      controller.findAttachment('att1', mockReq());
      expect(mockTvetService.findAttachmentById).toHaveBeenCalledWith('att1', 'tenant-1');
    });
  });

  describe('updateAttachment', () => {
    it('should call service with id, tenant_id, and dto', () => {
      const dto = { supervisor_name: 'Dr. Smith' } as any;
      controller.updateAttachment('att1', dto, mockReq());
      expect(mockTvetService.updateAttachment).toHaveBeenCalledWith('att1', 'tenant-1', expect.anything());
    });
  });

  describe('approveAttachment', () => {
    it('should call service with id, tenant_id, and approver sub', () => {
      controller.approveAttachment('att1', mockReq());
      expect(mockTvetService.approveAttachment).toHaveBeenCalledWith('att1', 'tenant-1', 'user-1');
    });
  });

  describe('startAttachment', () => {
    it('should call service with id and tenant_id', () => {
      controller.startAttachment('att1', mockReq());
      expect(mockTvetService.startAttachment).toHaveBeenCalledWith('att1', 'tenant-1');
    });
  });

  describe('completeAttachment', () => {
    it('should call service with id, tenant_id, and evaluation score', () => {
      const dto = { evaluationScore: 85 } as any;
      controller.completeAttachment('att1', dto, mockReq());
      expect(mockTvetService.completeAttachment).toHaveBeenCalledWith('att1', 'tenant-1', 85);
    });
  });

  describe('gradeAttachment', () => {
    it('should call service with id, tenant_id, and grading dto', () => {
      const dto = { supervisorScore: 80, assessorScore: 90 } as any;
      controller.gradeAttachment('att1', dto, mockReq());
      expect(mockTvetService.gradeAttachment).toHaveBeenCalledWith('att1', 'tenant-1', dto);
    });
  });

  // ========== LOGBOOK ==========
  describe('addLogbookEntry', () => {
    it('should call service with attachment_id and tenant_id merged', () => {
      const dto = { date: '2024-06-01', activities: 'Welding practice' } as any;
      controller.addLogbookEntry('att1', dto, mockReq());
      expect(mockTvetService.addLogbookEntry).toHaveBeenCalledWith(
        expect.objectContaining({ attachment_id: 'att1', tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.addLogbookEntry('att1', {} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findLogbookEntries', () => {
    it('should call service with attachmentId', () => {
      controller.findLogbookEntries('att1');
      expect(mockTvetService.findLogbookEntries).toHaveBeenCalledWith('att1');
    });
  });

  describe('updateLogbookEntry', () => {
    it('should call service with id, dto, and tenant_id', () => {
      const dto = { activities: 'Updated activities' } as any;
      controller.updateLogbookEntry('lb1', dto, mockReq());
      expect(mockTvetService.updateLogbookEntry).toHaveBeenCalledWith('lb1', expect.anything(), 'tenant-1');
    });
  });

  describe('approveLogbookEntry', () => {
    it('should call service with id, approver sub, and tenant_id', () => {
      controller.approveLogbookEntry('lb1', mockReq());
      expect(mockTvetService.approveLogbookEntry).toHaveBeenCalledWith('lb1', 'user-1', 'tenant-1');
    });
  });

  // ========== STUDENT PROGRESS ==========
  describe('getStudentProgress', () => {
    it('should call service with studentId, tenant_id, and programId', () => {
      const req = mockReq();
      (req as any).query = { programId: 'prog1' };
      controller.getStudentProgress('s1', 'prog1', req);
      expect(mockTvetService.getStudentCompetencyProgress).toHaveBeenCalledWith('s1', 'tenant-1', 'prog1');
    });
  });

  // ========== STATS ==========
  describe('getStats', () => {
    it('should call service with tenant_id', () => {
      controller.getStats(mockReq());
      expect(mockTvetService.getTvetStats).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getPrincipalStats', () => {
    it('should call service with tenant_id', () => {
      controller.getPrincipalStats(mockReq());
      expect(mockTvetService.getPrincipalStats).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getLiaisonStats', () => {
    it('should call service with tenant_id', () => {
      controller.getLiaisonStats(mockReq());
      expect(mockTvetService.getLiaisonStats).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getHodStats', () => {
    it('should call service with tenant_id', () => {
      controller.getHodStats(mockReq());
      expect(mockTvetService.getHodStats).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getWorkshopStats', () => {
    it('should call service with tenant_id', () => {
      controller.getWorkshopStats(mockReq());
      expect(mockTvetService.getWorkshopStats).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getPassRates', () => {
    it('should call service with tenant_id', () => {
      controller.getPassRates(mockReq());
      expect(mockTvetService.getCompetencyPassRates).toHaveBeenCalledWith('tenant-1');
    });
  });

  // ========== INSTRUCTOR ==========
  describe('getInstructorUnits', () => {
    it('should call service with tenant_id and user sub', () => {
      controller.getInstructorUnits(mockReq());
      expect(mockTvetService.getInstructorAssignedUnits).toHaveBeenCalledWith('tenant-1', 'user-1');
    });
  });

  describe('getPendingAssessmentsCount', () => {
    it('should call service with tenant_id and user sub', () => {
      controller.getPendingAssessmentsCount(mockReq());
      expect(mockTvetService.getPendingAssessmentsCount).toHaveBeenCalledWith('tenant-1', 'user-1');
    });
  });

  describe('getInstructorTraineeCount', () => {
    it('should call service with tenant_id and user sub', () => {
      controller.getInstructorTraineeCount(mockReq());
      expect(mockTvetService.getInstructorTraineeCount).toHaveBeenCalledWith('tenant-1', 'user-1');
    });
  });

  describe('getPendingLogbooksCount', () => {
    it('should call service with tenant_id', () => {
      controller.getPendingLogbooksCount(mockReq());
      expect(mockTvetService.getPendingLogbooksCount).toHaveBeenCalledWith('tenant-1');
    });
  });

  // ========== TRADES ==========
  describe('getTrades', () => {
    it('should call service with tenant_id', () => {
      controller.getTrades(mockReq());
      expect(mockTvetService.getTrades).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getTradeById', () => {
    it('should call service with id and tenant_id', () => {
      controller.getTradeById('t1', mockReq());
      expect(mockTvetService.getTradeById).toHaveBeenCalledWith('t1', 'tenant-1');
    });
  });

  describe('createTrade', () => {
    it('should call service with tenant_id and dto', () => {
      const dto = { name: 'Welding', code: 'WLD' } as any;
      controller.createTrade(mockReq(), dto);
      expect(mockTvetService.createTrade).toHaveBeenCalledWith('tenant-1', dto);
    });
  });

  describe('updateTrade', () => {
    it('should call service with id, tenant_id, and dto', () => {
      const dto = { name: 'Updated Trade' } as any;
      controller.updateTrade('t1', mockReq(), dto);
      expect(mockTvetService.updateTrade).toHaveBeenCalledWith('t1', 'tenant-1', dto);
    });
  });

  describe('deleteTrade', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteTrade('t1', mockReq());
      expect(mockTvetService.deleteTrade).toHaveBeenCalledWith('t1', 'tenant-1');
    });
  });

  // ========== INDUSTRY PARTNERS ==========
  describe('getPartners', () => {
    it('should call service with tenant_id', () => {
      controller.getPartners(mockReq());
      expect(mockTvetService.getPartners).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getPartnerById', () => {
    it('should call service with id and tenant_id', () => {
      controller.getPartnerById('p1', mockReq());
      expect(mockTvetService.getPartnerById).toHaveBeenCalledWith('p1', 'tenant-1');
    });
  });

  describe('createPartner', () => {
    it('should call service with tenant_id and dto', () => {
      const dto = { name: 'Acme Corp', contact_email: 'info@acme.com' } as any;
      controller.createPartner(mockReq(), dto);
      expect(mockTvetService.createPartner).toHaveBeenCalledWith('tenant-1', dto);
    });
  });

  describe('updatePartner', () => {
    it('should call service with id, tenant_id, and dto', () => {
      const dto = { name: 'Updated Partner' } as any;
      controller.updatePartner('p1', mockReq(), dto);
      expect(mockTvetService.updatePartner).toHaveBeenCalledWith('p1', 'tenant-1', dto);
    });
  });

  describe('deletePartner', () => {
    it('should call service with id and tenant_id', () => {
      controller.deletePartner('p1', mockReq());
      expect(mockTvetService.deletePartner).toHaveBeenCalledWith('p1', 'tenant-1');
    });
  });

  // ========== Error propagation ==========
  describe('error propagation', () => {
    it('should propagate errors from findCompetencyUnitById', async () => {
      mockTvetService.findCompetencyUnitById.mockRejectedValue(new Error('Not found'));
      await expect(controller.findCompetencyUnit('bad-id', mockReq())).rejects.toThrow('Not found');
    });

    it('should propagate errors from deleteTrade', async () => {
      mockTvetService.deleteTrade.mockRejectedValue(new Error('Has units'));
      await expect(controller.deleteTrade('t1', mockReq())).rejects.toThrow('Has units');
    });
  });
});
