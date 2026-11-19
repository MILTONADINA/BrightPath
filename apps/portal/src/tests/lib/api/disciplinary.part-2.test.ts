import { mockGet,mockPatch,mockPost,pageResponse } from './disciplinary.fixtures';
import {
completeSanction,
createCounselingSession,
createSanction,
fetchCounselingSessions,
fetchHearings,
fetchSanctions,
getDisciplinaryStats,
recordHearingOutcome,
scheduleHearing,
updateCounselingSession,
updateHearing,
updateSanction
} from '@/lib/api/disciplinary';
import { beforeEach,describe,expect,it,vi } from 'vitest';
describe('Disciplinary API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
describe('fetchHearings', () => {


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
});

});
