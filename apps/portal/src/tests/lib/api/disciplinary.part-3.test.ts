import { mockGet } from './disciplinary.fixtures';
import {
getDisciplinaryStats,
getStudentBehaviorSummary
} from '@/lib/api/disciplinary';
import { beforeEach,describe,expect,it,vi } from 'vitest';
describe('Disciplinary API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
describe('getDisciplinaryStats', () => {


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
