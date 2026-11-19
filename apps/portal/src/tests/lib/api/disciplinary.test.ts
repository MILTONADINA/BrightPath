import { mockGet,mockPatch,mockPost,pageResponse } from './disciplinary.fixtures';
import {
addDisciplinaryAction,
completeAction,
createIncident,
createIncidentWithTenant,
fetchDisciplinaryIncidents,
fetchHearings,
fetchIncidentById,
fetchIncidentsWithFilters,
markParentNotified,
resolveIncident,
updateAction,
updateIncident,
updateIncidentById
} from '@/lib/api/disciplinary';
import { beforeEach,describe,expect,it,vi } from 'vitest';
describe('Disciplinary API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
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
});

});
