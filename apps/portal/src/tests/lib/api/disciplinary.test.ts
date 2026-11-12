/**
 * Tests for disciplinary.ts API service layer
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
  fetchDisciplinaryIncidents,
  fetchIncidentsWithFilters,
  fetchIncidentById,
  createIncident,
  createIncidentWithTenant,
  updateIncident,
  updateIncidentById,
  resolveIncident,
  markParentNotified,
  deleteIncident,
  addDisciplinaryAction,
  updateAction,
  completeAction,
  fetchHearings,
  scheduleHearing,
  updateHearing,
  recordHearingOutcome,
  fetchSanctions,
  createSanction,
  updateSanction,
  completeSanction,
  createCounselingSession,
  fetchCounselingSessions,
  updateCounselingSession,
  getDisciplinaryStats,
  getStudentBehaviorSummary,
} from '@/lib/api/disciplinary';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);

const pageResponse = <T,>(rows: T[], total = rows.length, page = 1) => ({
  data: {
    data: rows,
    meta: { total, page, limit: 100, hasMore: page * 100 < total },
  },
});

describe('Disciplinary API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // INCIDENTS
  // ==========================================================================

  describe('fetchDisciplinaryIncidents', () => {
    it('should fetch incidents without filters', async () => {
      const incidents = [{ id: 'inc-1', status: 'pending', category: 'misconduct' }];
      mockGet.mockResolvedValue(pageResponse(incidents) as any);

      const result = await fetchDisciplinaryIncidents();

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/incidents', {
        params: { page: 1, limit: 100 },
      });
      expect(result).toEqual(incidents);
    });

    it('should fetch incidents with filters', async () => {
      const filters = { severity: 'major', status: 'pending' };
      mockGet.mockResolvedValue(pageResponse([{ id: 'inc-2' }]) as any);

      const result = await fetchDisciplinaryIncidents(filters);

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/incidents', {
        params: { ...filters, page: 1, limit: 100 },
      });
      expect(result).toEqual([{ id: 'inc-2', category: '' }]);
    });

    it('backfills `category` from the backend `incident_type` column', async () => {
      mockGet.mockResolvedValue(pageResponse([{ id: 'inc-b', incident_type: 'fighting' }]) as any);
      const result = await fetchDisciplinaryIncidents();
      expect(result[0].category).toBe('fighting');
    });

    it('should return empty array when no incidents', async () => {
      mockGet.mockResolvedValue(pageResponse([]) as any);
      const result = await fetchDisciplinaryIncidents();
      expect(result).toEqual([]);
    });

    it('exhausts pages so incident 101 remains searchable', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `incident-${index + 1}`,
        incident_type: 'conduct',
      }));
      mockGet
        .mockResolvedValueOnce(pageResponse(first, 101, 1) as any)
        .mockResolvedValueOnce(pageResponse([{ id: 'incident-101' }], 101, 2) as any);

      const result = await fetchDisciplinaryIncidents({ severity: 'major' });

      expect(result).toHaveLength(101);
      expect(result[100].id).toBe('incident-101');
      expect(mockGet).toHaveBeenNthCalledWith(2, '/disciplinary/incidents', {
        params: { severity: 'major', page: 2, limit: 100 },
      });
    });
  });

  describe('fetchIncidentsWithFilters', () => {
    it('should delegate to fetchDisciplinaryIncidents and backfill category', async () => {
      mockGet.mockResolvedValue(pageResponse([{ id: 'inc-3', incident_type: 'tardiness' }]) as any);
      const filters = { studentId: 'stu-1' };

      const result = await fetchIncidentsWithFilters(filters);

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/incidents', {
        params: { ...filters, page: 1, limit: 100 },
      });
      expect(result).toEqual([{ id: 'inc-3', incident_type: 'tardiness', category: 'tardiness' }]);
    });

    it('should work without filters', async () => {
      mockGet.mockResolvedValue(pageResponse([]) as any);
      const result = await fetchIncidentsWithFilters();
      expect(result).toEqual([]);
    });
  });

  describe('fetchIncidentById', () => {
    it('should fetch a single incident by ID', async () => {
      const incident = { id: 'inc-1', description: 'Test incident' };
      mockGet.mockResolvedValue({ data: incident } as any);

      const result = await fetchIncidentById('inc-1');

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/incidents/inc-1');
      expect(result).toEqual(incident);
    });
  });

  describe('createIncident', () => {
    it('should create a new incident', async () => {
      const input = {
        student_id: 'stu-1',
        incident_date: '2025-01-15',
        incident_type: 'minor' as const,
        category: 'tardiness',
        description: 'Late to class',
        reported_by: 'teacher-1',
      };
      const created = { id: 'inc-new', ...input, status: 'pending' };
      mockPost.mockResolvedValue({ data: created } as any);

      const result = await createIncident(input);

      // `category` is mapped onto the DTO's `incident_type` and dropped; the
      // present `incident_type` wins so the explicit value is preserved.
      const { category: _category, ...expected } = input;
      expect(mockPost).toHaveBeenCalledWith('/disciplinary/incidents', expected);
      expect(result).toEqual(created);
    });

    it('maps category onto incident_type when no incident_type is supplied', async () => {
      mockPost.mockResolvedValue({ data: { id: 'inc-c' } } as any);
      await createIncident({
        student_id: 'stu-1',
        incident_date: '2025-01-15',
        category: 'tardiness',
        severity: 'minor',
        description: 'Late to class',
      } as any);
      expect(mockPost).toHaveBeenCalledWith('/disciplinary/incidents', {
        student_id: 'stu-1',
        incident_date: '2025-01-15',
        incident_type: 'tardiness',
        severity: 'minor',
        description: 'Late to class',
      });
    });
  });

  describe('createIncidentWithTenant', () => {
    it('should delegate to createIncident', async () => {
      const input = {
        student_id: 'stu-1',
        incident_date: '2025-01-15',
        incident_type: 'moderate' as const,
        category: 'fighting',
        description: 'Altercation',
        reported_by: 'teacher-2',
      };
      const created = { id: 'inc-t', ...input };
      mockPost.mockResolvedValue({ data: created } as any);

      const result = await createIncidentWithTenant(input);

      const { category: _category, ...expected } = input;
      expect(mockPost).toHaveBeenCalledWith('/disciplinary/incidents', expected);
      expect(result).toEqual(created);
    });
  });

  describe('updateIncident', () => {
    it('should update an incident', async () => {
      const updated = { id: 'inc-1', description: 'Updated' };
      mockPatch.mockResolvedValue({ data: updated } as any);

      const result = await updateIncident('inc-1', { description: 'Updated' });

      expect(mockPatch).toHaveBeenCalledWith('/disciplinary/incidents/inc-1', { description: 'Updated' });
      expect(result).toEqual(updated);
    });
  });

  describe('updateIncidentById', () => {
    it('should delegate to updateIncident', async () => {
      const updated = { id: 'inc-1', category: 'vandalism' };
      mockPatch.mockResolvedValue({ data: updated } as any);

      const result = await updateIncidentById('inc-1', { category: 'vandalism' });

      // `category` is mapped onto the DTO's `incident_type` on edit too.
      expect(mockPatch).toHaveBeenCalledWith('/disciplinary/incidents/inc-1', { incident_type: 'vandalism' });
      expect(result).toEqual(updated);
    });
  });

  describe('resolveIncident', () => {
    it('should resolve an incident with notes', async () => {
      const resolved = { id: 'inc-1', status: 'resolved' };
      mockPatch.mockResolvedValue({ data: resolved } as any);

      const result = await resolveIncident('inc-1', 'Issue resolved');

      expect(mockPatch).toHaveBeenCalledWith('/disciplinary/incidents/inc-1', expect.objectContaining({
        status: 'resolved',
        resolution_notes: 'Issue resolved',
      }));
      expect(result).toEqual(resolved);
    });

    it('should include resolution_date as ISO string', async () => {
      mockPatch.mockResolvedValue({ data: {} } as any);

      await resolveIncident('inc-1', 'Done');

      const callBody = mockPatch.mock.calls[0][1] as any;
      expect(callBody.resolution_date).toBeDefined();
      expect(new Date(callBody.resolution_date).getTime()).not.toBeNaN();
    });
  });

  describe('markParentNotified', () => {
    it('should mark parent as notified', async () => {
      const notified = { id: 'inc-1', parent_notified: true };
      mockPatch.mockResolvedValue({ data: notified } as any);

      const result = await markParentNotified('inc-1');

      expect(mockPatch).toHaveBeenCalledWith('/disciplinary/incidents/inc-1', expect.objectContaining({
        parent_notified: true,
      }));
      expect(result).toEqual(notified);
    });

    it('should include notification_date', async () => {
      mockPatch.mockResolvedValue({ data: {} } as any);

      await markParentNotified('inc-2');

      const callBody = mockPatch.mock.calls[0][1] as any;
      expect(callBody.notification_date).toBeDefined();
    });
  });

  describe('deleteIncident', () => {
    it('should delete an incident', async () => {
      mockDelete.mockResolvedValue({} as any);

      await deleteIncident('inc-1');

      expect(mockDelete).toHaveBeenCalledWith('/disciplinary/incidents/inc-1');
    });
  });

  // ==========================================================================
  // ACTIONS
  // ==========================================================================

  describe('addDisciplinaryAction', () => {
    it('should create a disciplinary action', async () => {
      const input = {
        incident_id: 'inc-1',
        action_type: 'detention' as const,
        description: '2 hour detention',
        assigned_by: 'teacher-1',
      };
      const created = { id: 'act-1', ...input };
      mockPost.mockResolvedValue({ data: created } as any);

      const result = await addDisciplinaryAction(input);

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/actions', input);
      expect(result).toEqual(created);
    });
  });

  describe('updateAction', () => {
    it('should update an action', async () => {
      const updated = { id: 'act-1', description: 'Updated detention' };
      mockPatch.mockResolvedValue({ data: updated } as any);

      const result = await updateAction('act-1', { description: 'Updated detention' });

      expect(mockPatch).toHaveBeenCalledWith('/disciplinary/actions/act-1', { description: 'Updated detention' });
      expect(result).toEqual(updated);
    });
  });

  describe('completeAction', () => {
    it('should complete an action with notes', async () => {
      const completed = { id: 'act-1', status: 'completed' };
      mockPost.mockResolvedValue({ data: completed } as any);

      const result = await completeAction('act-1', 'Detention served');

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/actions/act-1/complete', { notes: 'Detention served' });
      expect(result).toEqual(completed);
    });

    it('should complete an action without notes', async () => {
      mockPost.mockResolvedValue({ data: { id: 'act-1' } } as any);

      await completeAction('act-1');

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/actions/act-1/complete', { notes: undefined });
    });
  });

  // ==========================================================================
  // HEARINGS
  // ==========================================================================

  describe('fetchHearings', () => {
    it('should fetch hearings without filters', async () => {
      const hearings = [{ id: 'hear-1' }];
      mockGet.mockResolvedValue(pageResponse(hearings) as any);

      const result = await fetchHearings();

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/hearings', {
        params: { page: 1, limit: 100 },
      });
      expect(result).toEqual(hearings);
    });

    it('should fetch hearings with filters', async () => {
      const filters = { studentId: 'stu-1', upcoming: true };
      mockGet.mockResolvedValue(pageResponse([]) as any);

      await fetchHearings(filters);

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/hearings', {
        params: { ...filters, page: 1, limit: 100 },
      });
    });

    it('aliases `status`/`outcome` from the backend `decision`/`decision_rationale` columns', async () => {
      mockGet.mockResolvedValue(pageResponse([
        { id: 'hear-a', decision: 'suspended', decision_rationale: 'Repeat offence' },
      ]) as any);

      const result: Array<Record<string, unknown>> = (await fetchHearings()).map((hearing) => ({ ...hearing }));

      expect(result[0].status).toBe('suspended');
      expect(result[0].outcome).toBe('Repeat offence');
    });

    it('exhausts pages so hearing 101 remains reachable', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `hearing-${index + 1}`,
      }));
      mockGet
        .mockResolvedValueOnce(pageResponse(first, 101, 1) as any)
        .mockResolvedValueOnce(pageResponse([{ id: 'hearing-101' }], 101, 2) as any);

      const result = await fetchHearings({ upcoming: true });

      expect(result).toHaveLength(101);
      expect(result[100].id).toBe('hearing-101');
      expect(mockGet).toHaveBeenNthCalledWith(2, '/disciplinary/hearings', {
        params: { upcoming: true, page: 2, limit: 100 },
      });
    });
  });

  describe('scheduleHearing', () => {
    it('should schedule a hearing', async () => {
      const input = {
        incident_id: 'inc-1',
        student_id: 'stu-1',
        hearing_date: '2025-02-01',
        hearing_time: '10:00',
        location: 'Main Hall',
        status: 'scheduled',
      };
      const created = { id: 'hear-1', ...input };
      mockPost.mockResolvedValue({ data: created } as any);

      const result = await scheduleHearing(input);

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/hearings', input);
      expect(result).toEqual(created);
    });
  });

  describe('updateHearing', () => {
    it('should update a hearing', async () => {
      const updated = { id: 'hear-1', venue: 'Room 202' };
      mockPatch.mockResolvedValue({ data: updated } as any);

      const result = await updateHearing('hear-1', { venue: 'Room 202' });

      expect(mockPatch).toHaveBeenCalledWith('/disciplinary/hearings/hear-1', { venue: 'Room 202' });
      expect(result).toEqual(updated);
    });
  });

  describe('recordHearingOutcome', () => {
    it('should record hearing outcome with sanction', async () => {
      const outcome = { id: 'hear-1', decision: 'guilty' };
      mockPost.mockResolvedValue({ data: outcome } as any);

      const result = await recordHearingOutcome('hear-1', 'guilty', 'Found responsible', 'suspension');

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/hearings/hear-1/outcome', {
        decision: 'guilty',
        notes: 'Found responsible',
        sanctionRecommended: 'suspension',
      });
      expect(result).toEqual(outcome);
    });

    it('should record hearing outcome without sanction', async () => {
      mockPost.mockResolvedValue({ data: {} } as any);

      await recordHearingOutcome('hear-1', 'not guilty', 'Insufficient evidence');

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/hearings/hear-1/outcome', {
        decision: 'not guilty',
        notes: 'Insufficient evidence',
        sanctionRecommended: undefined,
      });
    });
  });

  // ==========================================================================
  // SANCTIONS
  // ==========================================================================

  describe('fetchSanctions', () => {
    it('should fetch sanctions without filters', async () => {
      const sanctions = [{ id: 'san-1' }];
      mockGet.mockResolvedValue(pageResponse(sanctions) as any);

      const result = await fetchSanctions();

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/sanctions', {
        params: { page: 1, limit: 100 },
      });
      expect(result).toEqual(sanctions);
    });

    it('should fetch sanctions with filters', async () => {
      const filters = { studentId: 'stu-1', active: true };
      mockGet.mockResolvedValue(pageResponse([]) as any);

      await fetchSanctions(filters);

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/sanctions', {
        params: { ...filters, page: 1, limit: 100 },
      });
    });

    it('exhausts pages so sanction 101 remains reachable', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `sanction-${index + 1}`,
      }));
      mockGet
        .mockResolvedValueOnce(pageResponse(first, 101, 1) as any)
        .mockResolvedValueOnce(pageResponse([{ id: 'sanction-101' }], 101, 2) as any);

      const result = await fetchSanctions();

      expect(result).toHaveLength(101);
      expect(result[100].id).toBe('sanction-101');
      expect(mockGet).toHaveBeenNthCalledWith(2, '/disciplinary/sanctions', {
        params: { page: 2, limit: 100 },
      });
    });
  });

  describe('createSanction', () => {
    it('should create a sanction', async () => {
      const input = {
        incident_id: 'inc-1',
        student_id: 'stu-1',
        sanction_type: 'suspension',
        start_date: '2025-02-01',
        end_date: '2025-02-05',
        status: 'active',
        imposed_by: 'principal-1',
      };
      const created = { id: 'san-1', ...input };
      mockPost.mockResolvedValue({ data: created } as any);

      const result = await createSanction(input);

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/sanctions', input);
      expect(result).toEqual(created);
    });
  });

  describe('updateSanction', () => {
    it('should update a sanction', async () => {
      const updated = { id: 'san-1', end_date: '2025-02-10' };
      mockPatch.mockResolvedValue({ data: updated } as any);

      const result = await updateSanction('san-1', { end_date: '2025-02-10' });

      expect(mockPatch).toHaveBeenCalledWith('/disciplinary/sanctions/san-1', { end_date: '2025-02-10' });
      expect(result).toEqual(updated);
    });
  });

  describe('completeSanction', () => {
    it('should complete a sanction with notes', async () => {
      const completed = { id: 'san-1', status: 'completed' };
      mockPost.mockResolvedValue({ data: completed } as any);

      const result = await completeSanction('san-1', 'Student returned');

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/sanctions/san-1/complete', { notes: 'Student returned' });
      expect(result).toEqual(completed);
    });

    it('should complete a sanction without notes', async () => {
      mockPost.mockResolvedValue({ data: {} } as any);

      await completeSanction('san-1');

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/sanctions/san-1/complete', { notes: undefined });
    });
  });

  // ==========================================================================
  // COUNSELING
  // ==========================================================================

  describe('createCounselingSession', () => {
    it('should create a counseling session', async () => {
      const input = {
        student_id: 'stu-1',
        counselor_id: 'counselor-1',
        session_date: '2025-01-20',
        session_type: 'individual',
        duration_minutes: 45,
        notes: 'Initial session',
      };
      const created = { id: 'counsel-1', ...input };
      mockPost.mockResolvedValue({ data: created } as any);

      const result = await createCounselingSession(input);

      expect(mockPost).toHaveBeenCalledWith('/disciplinary/counseling', input);
      expect(result).toEqual(created);
    });
  });

  describe('fetchCounselingSessions', () => {
    it('should fetch counseling sessions by student', async () => {
      const sessions = [{ id: 'counsel-1' }];
      mockGet.mockResolvedValue({ data: sessions } as any);

      const result = await fetchCounselingSessions('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/counseling', {
        params: { studentId: 'stu-1', counselorId: undefined },
      });
      expect(result).toEqual(sessions);
    });

    it('should fetch counseling sessions by counselor', async () => {
      mockGet.mockResolvedValue({ data: [] } as any);

      await fetchCounselingSessions(undefined, 'counselor-1');

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/counseling', {
        params: { studentId: undefined, counselorId: 'counselor-1' },
      });
    });

    it('should fetch all counseling sessions when no params', async () => {
      mockGet.mockResolvedValue({ data: [] } as any);

      await fetchCounselingSessions();

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/counseling', {
        params: { studentId: undefined, counselorId: undefined },
      });
    });
  });

  describe('updateCounselingSession', () => {
    it('should update a counseling session', async () => {
      const updated = { id: 'counsel-1', follow_up_required: true };
      mockPatch.mockResolvedValue({ data: updated } as any);

      const result = await updateCounselingSession('counsel-1', { follow_up_required: true });

      expect(mockPatch).toHaveBeenCalledWith('/disciplinary/counseling/counsel-1', { follow_up_required: true });
      expect(result).toEqual(updated);
    });
  });

  // ==========================================================================
  // STATS & SUMMARIES
  // ==========================================================================

  describe('getDisciplinaryStats', () => {
    it('should fetch stats without date range', async () => {
      const stats = { total: 25, pending: 5, thisMonth: 3 };
      mockGet.mockResolvedValue({ data: stats } as any);

      const result = await getDisciplinaryStats();

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/stats', {
        params: { fromDate: undefined, toDate: undefined },
      });
      expect(result).toEqual(stats);
    });

    it('should fetch stats with date range', async () => {
      const stats = { total: 10, pending: 2, thisMonth: 1, bySeverity: { minor: 5, major: 5 } };
      mockGet.mockResolvedValue({ data: stats } as any);

      const result = await getDisciplinaryStats('2025-01-01', '2025-01-31');

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/stats', {
        params: { fromDate: '2025-01-01', toDate: '2025-01-31' },
      });
      expect(result).toEqual(stats);
    });
  });

  describe('getStudentBehaviorSummary', () => {
    it('should fetch student behavior summary', async () => {
      const summary = {
        totalIncidents: 3,
        openIncidents: 1,
        activeSanctions: 0,
        counselingSessions: 2,
      };
      mockGet.mockResolvedValue({ data: summary } as any);

      const result = await getStudentBehaviorSummary('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/disciplinary/students/stu-1/summary');
      expect(result).toEqual(summary);
    });
  });
});
