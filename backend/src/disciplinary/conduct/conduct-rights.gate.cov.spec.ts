import {
  hasProtectedRightsConflict,
  loadConductRightsFacts,
  runRightsGate,
} from './conduct-rights.gate';

describe('conduct rights gate edge paths', () => {
  it('rethrows an unexpected error instead of reporting it as a rights conflict', () => {
    expect(() => hasProtectedRightsConflict(null as any)).toThrow(TypeError);
  });

  it('runRightsGate passes an unexpected non-gate error through unchanged', () => {
    const boom = new Error('boom');
    expect(() =>
      runRightsGate(() => {
        throw boom;
      }),
    ).toThrow(boom);
  });

  it('loadConductRightsFacts answers Incident not found when the incident or its school is missing', async () => {
    const noIncident: any = {
      behavior_incidents: { findFirst: jest.fn().mockResolvedValue(null) },
      students: { findFirst: jest.fn() },
    };
    await expect(
      loadConductRightsFacts(noIncident, 'tn', 'inc', null),
    ).rejects.toThrow('Incident not found');
    expect(noIncident.students.findFirst).not.toHaveBeenCalled();
    expect(
      noIncident.behavior_incidents.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'inc', tenant_id: 'tn', deleted_at: null });
    const noSchool: any = {
      behavior_incidents: {
        findFirst: jest.fn().mockResolvedValue({ student_id: 's1' }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: null }),
      },
    };
    await expect(
      loadConductRightsFacts(noSchool, 'tn', 'inc', null),
    ).rejects.toThrow('Incident not found');
  });
});
