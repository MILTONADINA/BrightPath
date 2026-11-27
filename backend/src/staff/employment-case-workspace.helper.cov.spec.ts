import {
  callerStaffRows,
  caseScopeForRoleHolder,
  caseStates,
  investigationForSubject,
  loadWorkspace,
} from './employment-case-workspace.helper';

function tx(overrides: Record<string, unknown> = {}) {
  return {
    staff: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'st-1', organization_id: 'org-1' }]),
    },
    employment_case_roles: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
    },
    employment_investigations: { findFirst: jest.fn().mockResolvedValue(null) },
    employment_complaint_events: { findMany: jest.fn().mockResolvedValue([]) },
    employment_complaints: { findFirst: jest.fn().mockResolvedValue(null) },
    employment_findings: { findMany: jest.fn().mockResolvedValue([]) },
    employment_decisions: { findMany: jest.fn().mockResolvedValue([]) },
    ...overrides,
  };
}

describe('employment case workspace helper', () => {
  it('returns null when the caller has no staff row', async () => {
    const client = tx();
    client.staff.findMany.mockResolvedValue([]);
    expect(
      await caseScopeForRoleHolder(
        client as never,
        'tenant-a',
        'case-1',
        'user-1',
      ),
    ).toBeNull();
    expect(
      await investigationForSubject(
        client as never,
        'tenant-a',
        'case-1',
        'user-1',
      ),
    ).toBeNull();
    expect(
      callerStaffRows(client as never, 'tenant-a', 'user-1'),
    ).toBeDefined();
  });

  it('scopes a role holder and loads investigator versus decider sections', async () => {
    const client = tx();
    client.employment_case_roles.findFirst.mockResolvedValueOnce(null);
    expect(
      await caseScopeForRoleHolder(
        client as never,
        'tenant-a',
        'case-1',
        'user-1',
      ),
    ).toBeNull();
    client.employment_case_roles.findFirst.mockResolvedValue({
      organization_id: 'org-1',
    });
    expect(
      await caseScopeForRoleHolder(
        client as never,
        'tenant-a',
        'case-1',
        'user-1',
      ),
    ).toEqual({
      tenantId: 'tenant-a',
      organizationId: 'org-1',
    });
    client.employment_investigations.findFirst.mockResolvedValue({
      id: 'inv-1',
      organization_id: 'org-1',
    });
    expect(
      await investigationForSubject(
        client as never,
        'tenant-a',
        'case-1',
        'user-1',
      ),
    ).toMatchObject({ id: 'inv-1' });
    expect((await caseStates(client as never, 'tenant-a', [], [])).size).toBe(
      0,
    );
    const states = await caseStates(
      client as never,
      'tenant-a',
      ['org-1'],
      ['case-1'],
    );
    expect(states.get('case-1')).toEqual(expect.any(String));
    expect(
      await loadWorkspace(
        client as never,
        { tenantId: 'tenant-a', organizationId: 'org-1' },
        'case-1',
        'investigator',
      ),
    ).toBeNull();
    client.employment_complaints.findFirst.mockResolvedValue({
      id: 'case-1',
      category: 'conduct',
      received_on: '2026-01-01',
      allegation_ref: 'alg-1',
      complainant_staff_id: 'st-9',
    });
    client.employment_investigations.findFirst.mockResolvedValue({
      id: 'inv-1',
      staff_id: 'st-2',
      investigator_staff_id: 'st-1',
      created_at: new Date('2026-01-02T00:00:00Z'),
    });
    const workspace = await loadWorkspace(
      client as never,
      { tenantId: 'tenant-a', organizationId: 'org-1' },
      'case-1',
      'decision_maker',
    );
    expect(workspace?.allegation_ref).toBeNull();
    expect(workspace?.findings).toEqual([]);
    expect(client.employment_findings.findMany).toHaveBeenCalled();
    expect(client.employment_decisions.findMany).toHaveBeenCalled();
  });
});
