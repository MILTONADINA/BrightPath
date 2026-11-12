/**
 * Tests for tvet.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  createCompetencyUnit,
  fetchCompetencyUnits,
  fetchCompetencyUnitById,
  updateCompetencyUnit,
  deleteCompetencyUnit,
  assessCompetency,
  fetchStudentCompetencies,
  updateCompetencyAssessment,
  deleteCompetencyAssessment,
  createIndustryAttachment,
  fetchStudentAttachments,
  fetchAttachmentById,
  updateAttachment,
  approveIndustryAttachment,
  startAttachment,
  updateAttachmentStatus,
  gradeIndustryAttachment,
  completeAttachment,
  createLogbookEntry,
  fetchAttachmentLogbook,
  updateLogbookEntry,
  approveLogbookEntry,
  getCompetencyCompletionSummary,
  fetchTvetStats,
  fetchTVETPrincipalStats,
  fetchTVETLiaisonStats,
  fetchTVETHODStats,
  fetchTVETWorkshopStats,
  fetchCompetencyPassRates,
  fetchInstructorUnits,
  fetchPendingAssessmentsCount,
  fetchInstructorTraineeCount,
  fetchPendingLogbooksCount,
  fetchTrades,
  getTradeById,
  createTrade,
  updateTrade,
  deleteTrade,
  fetchPartners,
  getPartnerById,
  createPartner,
  updatePartner,
  deletePartner,
  fetchPlacements,
  fetchCompetencyUnitsWithAssignments,
  fetchEquipment,
  fetchInstructorWorkload,
  assignInstructorToUnit,
  updateEquipmentStatus,
  logEquipmentMaintenance,
} from '@/lib/api/tvet';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);

describe('TVET API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // COMPETENCY UNITS
  // ============================================================================

  describe('createCompetencyUnit', () => {
    it('should post competency unit', async () => {
      const input = {
        program_id: 'p1',
        unit_code: 'CU001',
        unit_title: 'Welding',
        theory_hours: 40,
        practical_hours: 60,
        total_hours: 100,
        level: 1,
        is_core: true,
      };
      mockPost.mockResolvedValue({ data: { id: 'cu1', ...input } });
      const res = await createCompetencyUnit(input);
      expect(mockPost).toHaveBeenCalledWith('/tvet/competency-units', input);
      expect(res.id).toBe('cu1');
    });
  });

  describe('fetchCompetencyUnits', () => {
    it('exhausts units with filters through the authoritative cursor', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: { data: [{ id: 'cu1' }], meta: { hasMore: true, nextCursor: 'unit-1' } },
        } as never)
        .mockResolvedValueOnce({
          data: { data: [{ id: 'cu2' }], meta: { hasMore: false, nextCursor: null } },
        } as never);
      const res = await fetchCompetencyUnits('p1', 2, 'weld');
      expect(mockGet).toHaveBeenNthCalledWith(1, '/tvet/competency-units', {
        params: { programId: 'p1', level: 2, search: 'weld', limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/tvet/competency-units', {
        params: { programId: 'p1', level: 2, search: 'weld', limit: 100, after: 'unit-1' },
      });
      expect(res).toEqual([{ id: 'cu1' }, { id: 'cu2' }]);
    });
  });

  describe('fetchCompetencyUnitById', () => {
    it('should get unit by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'cu1' } });
      const res = await fetchCompetencyUnitById('cu1');
      expect(mockGet).toHaveBeenCalledWith('/tvet/competency-units/cu1');
      expect(res.id).toBe('cu1');
    });
  });

  describe('updateCompetencyUnit', () => {
    it('should patch unit', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'cu1', unit_title: 'Updated' } });
      const res = await updateCompetencyUnit('cu1', { unit_title: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/tvet/competency-units/cu1', {
        unit_title: 'Updated',
      });
      expect(res.unit_title).toBe('Updated');
    });
  });

  describe('deleteCompetencyUnit', () => {
    it('should delete unit', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deleteCompetencyUnit('cu1');
      expect(mockDelete).toHaveBeenCalledWith('/tvet/competency-units/cu1');
    });
  });

  // ============================================================================
  // COMPETENCY ASSESSMENTS
  // ============================================================================

  describe('assessCompetency', () => {
    it('should post assessment', async () => {
      const input = { student_id: 's1', unit_id: 'cu1', enrollment_id: 'e1', attempt_number: 1 };
      mockPost.mockResolvedValue({ data: { id: 'ca1', overall_result: 'competent' } });
      const res = await assessCompetency(input);
      expect(mockPost).toHaveBeenCalledWith('/tvet/assessments', input);
      expect(res.overall_result).toBe('competent');
    });
  });

  describe('fetchStudentCompetencies', () => {
    it('should get assessments with filters', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ca1' }] });
      const res = await fetchStudentCompetencies('s1', 'cu1', 'competent');
      expect(mockGet).toHaveBeenCalledWith('/tvet/assessments', {
        params: { studentId: 's1', unitId: 'cu1', result: 'competent' },
      });
      expect(res).toEqual([{ id: 'ca1' }]);
    });
  });

  describe('updateCompetencyAssessment', () => {
    it('should patch assessment', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'ca1' } });
      const res = await updateCompetencyAssessment('ca1', { feedback: 'Good work' });
      expect(mockPatch).toHaveBeenCalledWith('/tvet/assessments/ca1', { feedback: 'Good work' });
      expect(res.id).toBe('ca1');
    });
  });

  describe('deleteCompetencyAssessment', () => {
    it('should delete assessment', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deleteCompetencyAssessment('ca1');
      expect(mockDelete).toHaveBeenCalledWith('/tvet/assessments/ca1');
    });
  });

  // ============================================================================
  // INDUSTRY ATTACHMENTS
  // ============================================================================

  describe('createIndustryAttachment', () => {
    it('should post attachment', async () => {
      const input = {
        student_id: 's1',
        enrollment_id: 'e1',
        company_name: 'Corp',
        start_date: '2026-06-01',
        end_date: '2026-08-31',
      };
      mockPost.mockResolvedValue({ data: { id: 'ia1', status: 'pending' } });
      const res = await createIndustryAttachment(input);
      expect(mockPost).toHaveBeenCalledWith('/tvet/attachments', input);
      expect(res.status).toBe('pending');
    });
  });

  describe('fetchStudentAttachments', () => {
    it('should get attachments with filters', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ia1' }] });
      const res = await fetchStudentAttachments('s1', 'ongoing');
      expect(mockGet).toHaveBeenCalledWith('/tvet/attachments', {
        params: { studentId: 's1', status: 'ongoing' },
      });
      expect(res).toEqual([{ id: 'ia1' }]);
    });
  });

  describe('fetchAttachmentById', () => {
    it('should get attachment by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'ia1' } });
      const res = await fetchAttachmentById('ia1');
      expect(mockGet).toHaveBeenCalledWith('/tvet/attachments/ia1');
      expect(res.id).toBe('ia1');
    });
  });

  describe('updateAttachment', () => {
    it('should patch attachment', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'ia1' } });
      const res = await updateAttachment('ia1', { company_name: 'New Corp' });
      expect(mockPatch).toHaveBeenCalledWith('/tvet/attachments/ia1', { company_name: 'New Corp' });
      expect(res.id).toBe('ia1');
    });
  });

  describe('approveIndustryAttachment', () => {
    it('should approve attachment', async () => {
      mockPost.mockResolvedValue({ data: { id: 'ia1', status: 'approved' } });
      const res = await approveIndustryAttachment('ia1', {
        baseVersion: 3,
        reason: 'Site and plan evidence reviewed',
        intentId: 'intent-approve-01',
      });
      expect(mockPost).toHaveBeenCalledWith('/tvet/attachments/ia1/approve', {
        intent_id: 'intent-approve-01',
        base_version: 3,
        reason: 'Site and plan evidence reviewed',
      });
      expect(res.status).toBe('approved');
    });

    it('should send a fresh intent_id and the reviewed evidence versions when given', async () => {
      mockPost.mockResolvedValue({ data: { id: 'ia1', status: 'approved' } });
      await approveIndustryAttachment('ia1', {
        baseVersion: 1,
        reason: 'ok',
        evidenceVersions: { 'site.insurance': 2 },
      });
      const body = mockPost.mock.calls.at(-1)?.[1] as Record<string, unknown>;
      expect(body.intent_id).toEqual(expect.any(String));
      expect((body.intent_id as string).length).toBeGreaterThan(0);
      expect(body.evidence_versions).toEqual({ 'site.insurance': 2 });
    });
  });

  describe('startAttachment', () => {
    it('should start attachment', async () => {
      mockPost.mockResolvedValue({ data: { id: 'ia1', status: 'ongoing' } });
      const res = await startAttachment('ia1', 'intent-start-01');
      expect(mockPost).toHaveBeenCalledWith('/tvet/attachments/ia1/start', {
        intent_id: 'intent-start-01',
      });
      expect(res.status).toBe('ongoing');
    });
  });

  describe('updateAttachmentStatus', () => {
    it('should update status', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'ia1', status: 'completed' } });
      const res = await updateAttachmentStatus('ia1', 'completed');
      expect(mockPatch).toHaveBeenCalledWith('/tvet/attachments/ia1', { status: 'completed' });
      expect(res.status).toBe('completed');
    });
  });

  describe('gradeIndustryAttachment', () => {
    it('should grade attachment', async () => {
      const scores = { industry_supervisor_score: 85, institution_assessor_score: 90 };
      mockPost.mockResolvedValue({ data: { id: 'ia1', ...scores } });
      const res = await gradeIndustryAttachment('ia1', scores);
      expect(mockPost).toHaveBeenCalledWith('/tvet/attachments/ia1/grade', scores);
      expect(res.industry_supervisor_score).toBe(85);
    });
  });

  describe('completeAttachment', () => {
    it('should complete attachment', async () => {
      mockPost.mockResolvedValue({ data: { id: 'ia1', status: 'completed' } });
      const res = await completeAttachment('ia1', 88);
      expect(mockPost).toHaveBeenCalledWith('/tvet/attachments/ia1/complete', {
        evaluationScore: 88,
      });
      expect(res.status).toBe('completed');
    });
  });

  // ============================================================================
  // LOGBOOK ENTRIES
  // ============================================================================

  describe('createLogbookEntry', () => {
    it('should post logbook entry', async () => {
      const input = {
        attachment_id: 'ia1',
        entry_date: '2026-06-15',
        activities_description: 'Learned welding',
      };
      mockPost.mockResolvedValue({ data: { id: 'lb1' } });
      const res = await createLogbookEntry(input);
      expect(mockPost).toHaveBeenCalledWith('/tvet/attachments/ia1/logbook', input);
      expect(res.id).toBe('lb1');
    });
  });

  describe('fetchAttachmentLogbook', () => {
    it('should get logbook entries', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'lb1' }] });
      const res = await fetchAttachmentLogbook('ia1');
      expect(mockGet).toHaveBeenCalledWith('/tvet/attachments/ia1/logbook');
      expect(res).toEqual([{ id: 'lb1' }]);
    });
  });

  describe('updateLogbookEntry', () => {
    it('should patch logbook entry', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'lb1' } });
      const res = await updateLogbookEntry('lb1', { activities_description: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/tvet/logbook/lb1', {
        activities_description: 'Updated',
      });
      expect(res.id).toBe('lb1');
    });
  });

  describe('approveLogbookEntry', () => {
    it('should approve logbook entry', async () => {
      mockPost.mockResolvedValue({ data: { id: 'lb1' } });
      const res = await approveLogbookEntry('lb1');
      expect(mockPost).toHaveBeenCalledWith('/tvet/logbook/lb1/approve');
      expect(res.id).toBe('lb1');
    });
  });

  // ============================================================================
  // STUDENT PROGRESS
  // ============================================================================

  describe('getCompetencyCompletionSummary', () => {
    it('should get progress with programId', async () => {
      mockGet.mockResolvedValue({
        data: {
          progress: [],
          summary: {
            totalUnits: 10,
            competentUnits: 5,
            progressPercentage: 50,
            notYetCompetent: 3,
            notAssessed: 2,
          },
        },
      });
      const res = await getCompetencyCompletionSummary('s1', 'p1');
      expect(mockGet).toHaveBeenCalledWith('/tvet/students/s1/progress', {
        params: { programId: 'p1' },
      });
      expect(res.summary.progressPercentage).toBe(50);
    });

    it('should get progress without programId', async () => {
      mockGet.mockResolvedValue({
        data: {
          progress: [],
          summary: {
            totalUnits: 0,
            competentUnits: 0,
            progressPercentage: 0,
            notYetCompetent: 0,
            notAssessed: 0,
          },
        },
      });
      await getCompetencyCompletionSummary('s1');
      expect(mockGet).toHaveBeenCalledWith('/tvet/students/s1/progress', { params: undefined });
    });
  });

  // ============================================================================
  // DASHBOARD STATS
  // ============================================================================

  describe('fetchTvetStats', () => {
    it('should get tvet stats', async () => {
      mockGet.mockResolvedValue({ data: { totalCompetencyUnits: 50 } });
      const res = await fetchTvetStats();
      expect(mockGet).toHaveBeenCalledWith('/tvet/stats');
      expect(res.totalCompetencyUnits).toBe(50);
    });
  });

  describe('fetchTVETPrincipalStats', () => {
    it('should get principal stats', async () => {
      mockGet.mockResolvedValue({ data: { students: 200 } });
      const res = await fetchTVETPrincipalStats();
      expect(mockGet).toHaveBeenCalledWith('/tvet/stats/principal');
      expect(res.students).toBe(200);
    });
  });

  describe('fetchTVETLiaisonStats', () => {
    it('should get liaison stats', async () => {
      mockGet.mockResolvedValue({ data: { totalPartners: 10 } });
      const res = await fetchTVETLiaisonStats();
      expect(mockGet).toHaveBeenCalledWith('/tvet/stats/liaison');
      expect(res.totalPartners).toBe(10);
    });
  });

  describe('fetchTVETHODStats', () => {
    it('should get HOD stats', async () => {
      mockGet.mockResolvedValue({ data: { units: 15 } });
      const res = await fetchTVETHODStats();
      expect(mockGet).toHaveBeenCalledWith('/tvet/stats/hod');
      expect(res.units).toBe(15);
    });
  });

  describe('fetchTVETWorkshopStats', () => {
    it('should get workshop stats', async () => {
      mockGet.mockResolvedValue({ data: { total: 20, available: 15 } });
      const res = await fetchTVETWorkshopStats();
      expect(mockGet).toHaveBeenCalledWith('/tvet/stats/workshop');
      expect(res.total).toBe(20);
    });
  });

  describe('fetchCompetencyPassRates', () => {
    it('should get pass rates', async () => {
      mockGet.mockResolvedValue({ data: { cu1: { total: 20, passed: 15 } } });
      const res = await fetchCompetencyPassRates();
      expect(mockGet).toHaveBeenCalledWith('/tvet/stats/pass-rates');
      expect(res['cu1'].passed).toBe(15);
    });
  });

  // ============================================================================
  // INSTRUCTOR ENDPOINTS
  // ============================================================================

  describe('fetchInstructorUnits', () => {
    it('should get instructor units', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'cu1' }] });
      const res = await fetchInstructorUnits();
      expect(mockGet).toHaveBeenCalledWith('/tvet/instructor/units');
      expect(res).toEqual([{ id: 'cu1' }]);
    });
  });

  describe('fetchPendingAssessmentsCount', () => {
    it('should get pending count', async () => {
      mockGet.mockResolvedValue({ data: 5 });
      const res = await fetchPendingAssessmentsCount();
      expect(mockGet).toHaveBeenCalledWith('/tvet/instructor/pending-assessments');
      expect(res).toBe(5);
    });
  });

  describe('fetchInstructorTraineeCount', () => {
    it('should get trainee count', async () => {
      mockGet.mockResolvedValue({ data: 30 });
      const res = await fetchInstructorTraineeCount();
      expect(mockGet).toHaveBeenCalledWith('/tvet/instructor/trainee-count');
      expect(res).toBe(30);
    });
  });

  describe('fetchPendingLogbooksCount', () => {
    it('should get pending logbooks count', async () => {
      mockGet.mockResolvedValue({ data: 8 });
      const res = await fetchPendingLogbooksCount();
      expect(mockGet).toHaveBeenCalledWith('/tvet/logbooks/pending-count');
      expect(res).toBe(8);
    });
  });

  // ============================================================================
  // TRADES
  // ============================================================================

  describe('fetchTrades', () => {
    it('exhausts all cursor pages', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: { data: [{ id: 'tr1' }], meta: { hasMore: true, nextCursor: 'trade-1' } },
        } as never)
        .mockResolvedValueOnce({
          data: { data: [{ id: 'tr2' }], meta: { hasMore: false, nextCursor: null } },
        } as never);
      const res = await fetchTrades();
      expect(mockGet).toHaveBeenNthCalledWith(1, '/tvet/trades', {
        params: { limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/tvet/trades', {
        params: { limit: 100, after: 'trade-1' },
      });
      expect(res).toEqual([{ id: 'tr1' }, { id: 'tr2' }]);
    });
  });

  describe('getTradeById', () => {
    it('should get trade by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'tr1', name: 'Welding' } });
      const res = await getTradeById('tr1');
      expect(mockGet).toHaveBeenCalledWith('/tvet/trades/tr1');
      expect(res.name).toBe('Welding');
    });
  });

  describe('createTrade', () => {
    it('should create trade', async () => {
      mockPost.mockResolvedValue({ data: { id: 'tr1' } });
      const res = await createTrade({ name: 'Welding', code: 'WLD' });
      expect(mockPost).toHaveBeenCalledWith('/tvet/trades', { name: 'Welding', code: 'WLD' });
      expect(res.id).toBe('tr1');
    });
  });

  describe('updateTrade', () => {
    it('should update trade', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'tr1', name: 'Updated' } });
      const res = await updateTrade('tr1', { name: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/tvet/trades/tr1', { name: 'Updated' });
      expect(res.name).toBe('Updated');
    });
  });

  describe('deleteTrade', () => {
    it('should delete trade', async () => {
      mockDelete.mockResolvedValue({ data: { success: true, message: 'Deleted' } });
      const res = await deleteTrade('tr1');
      expect(mockDelete).toHaveBeenCalledWith('/tvet/trades/tr1');
      expect(res.success).toBe(true);
    });
  });

  // ============================================================================
  // PARTNERS
  // ============================================================================

  describe('fetchPartners', () => {
    it('exhausts the authoritative cursor envelope', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: { data: [{ id: 'pt1' }], meta: { hasMore: true, nextCursor: 'cursor-1' } },
        })
        .mockResolvedValueOnce({
          data: { data: [{ id: 'pt2' }], meta: { hasMore: false, nextCursor: null } },
        });
      const res = await fetchPartners();
      expect(mockGet).toHaveBeenNthCalledWith(1, '/tvet/partners', { params: { limit: 100 } });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/tvet/partners', {
        params: { limit: 100, after: 'cursor-1' },
      });
      expect(res).toEqual([{ id: 'pt1' }, { id: 'pt2' }]);
    });

    it('rejects a bare array instead of silently treating it as complete', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'pt1' }] });
      await expect(fetchPartners()).rejects.toThrow(/invalid cursor envelope/i);
    });
  });

  describe('getPartnerById', () => {
    it('should get partner by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'pt1' } });
      const res = await getPartnerById('pt1');
      expect(mockGet).toHaveBeenCalledWith('/tvet/partners/pt1');
      expect(res.id).toBe('pt1');
    });
  });

  describe('createPartner', () => {
    it('should create partner', async () => {
      mockPost.mockResolvedValue({ data: { id: 'pt1' } });
      const res = await createPartner({ company_name: 'Corp Ltd' });
      expect(mockPost).toHaveBeenCalledWith('/tvet/partners', { company_name: 'Corp Ltd' });
      expect(res.id).toBe('pt1');
    });
  });

  describe('updatePartner', () => {
    it('should update partner', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'pt1' } });
      const res = await updatePartner('pt1', { company_name: 'New Corp' });
      expect(mockPatch).toHaveBeenCalledWith('/tvet/partners/pt1', { company_name: 'New Corp' });
      expect(res.id).toBe('pt1');
    });
  });

  describe('deletePartner', () => {
    it('should delete partner', async () => {
      mockDelete.mockResolvedValue({ data: { success: true, message: 'Deleted' } });
      const res = await deletePartner('pt1');
      expect(mockDelete).toHaveBeenCalledWith('/tvet/partners/pt1');
      expect(res.success).toBe(true);
    });
  });

  // ============================================================================
  // PLACEMENTS & EQUIPMENT
  // ============================================================================

  describe('fetchPlacements', () => {
    it('exhausts placements with status', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: { data: [{ id: 'pl1' }], meta: { hasMore: true, nextCursor: 'placement-1' } },
        } as never)
        .mockResolvedValueOnce({
          data: { data: [{ id: 'pl2' }], meta: { hasMore: false, nextCursor: null } },
        } as never);
      const res = await fetchPlacements('active');
      expect(mockGet).toHaveBeenNthCalledWith(1, '/tvet/placements', {
        params: { status: 'active', limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/tvet/placements', {
        params: { status: 'active', limit: 100, after: 'placement-1' },
      });
      expect(res).toEqual([{ id: 'pl1' }, { id: 'pl2' }]);
    });

    it('should get all placements without status', async () => {
      mockGet.mockResolvedValue({
        data: { data: [], meta: { hasMore: false, nextCursor: null } },
      } as never);
      await fetchPlacements();
      expect(mockGet).toHaveBeenCalledWith('/tvet/placements', {
        params: { limit: 100 },
      });
    });
  });

  describe('fetchCompetencyUnitsWithAssignments', () => {
    it('gets every unit page with assignments', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: { data: [{ id: 'cu1' }], meta: { hasMore: true, nextCursor: 'cu-1' } },
        } as never)
        .mockResolvedValueOnce({
          data: { data: [{ id: 'cu2' }], meta: { hasMore: false, nextCursor: null } },
        } as never);
      const res = await fetchCompetencyUnitsWithAssignments();
      expect(mockGet).toHaveBeenNthCalledWith(1, '/tvet/competency-units', {
        params: { limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/tvet/competency-units', {
        params: { limit: 100, after: 'cu-1' },
      });
      expect(res).toEqual([{ id: 'cu1' }, { id: 'cu2' }]);
    });
  });

  describe('fetchEquipment', () => {
    it('should get equipment with workshopId', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'eq1' }] });
      const res = await fetchEquipment('w1');
      expect(mockGet).toHaveBeenCalledWith('/tvet/equipment', {
        params: { workshopId: 'w1' },
      });
      expect(res).toEqual([{ id: 'eq1' }]);
    });
  });

  // ============================================================================
  // INSTRUCTOR WORKLOAD
  // ============================================================================

  describe('fetchInstructorWorkload', () => {
    it('should get instructor workload as a record keyed by instructor', async () => {
      mockGet.mockResolvedValue({ data: { i1: { units: 2, hours: 30 } } });
      const res = await fetchInstructorWorkload();
      expect(mockGet).toHaveBeenCalledWith('/tvet/instructors/workload');
      expect(res).toEqual({ i1: { units: 2, hours: 30 } });
    });
  });

  describe('assignInstructorToUnit', () => {
    it('should assign instructor', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await assignInstructorToUnit('t1', 'cu1', 'i1');
      expect(mockPost).toHaveBeenCalledWith('/tvet/competency-units/assign', {
        unitId: 'cu1',
        instructorId: 'i1',
      });
    });
  });

  // ============================================================================
  // EQUIPMENT MANAGEMENT
  // ============================================================================

  describe('updateEquipmentStatus', () => {
    it('should update equipment status', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'eq1', status: 'maintenance' } });
      const res = await updateEquipmentStatus('eq1', 'maintenance');
      expect(mockPatch).toHaveBeenCalledWith('/tvet/equipment/eq1', { status: 'maintenance' });
      expect(res.status).toBe('maintenance');
    });
  });

  describe('logEquipmentMaintenance', () => {
    it('should log maintenance', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await logEquipmentMaintenance('eq1', 'Replaced belt');
      expect(mockPost).toHaveBeenCalledWith('/tvet/equipment/eq1/maintenance', {
        notes: 'Replaced belt',
      });
    });
  });
});
