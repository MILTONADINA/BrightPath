import { EmploymentCaseWorkspaceService } from './employment-case-workspace.service';
import * as helper from './employment-case-workspace.helper';
import * as guard from './employment-case-role.guard';

jest.mock('./employment-case-workspace.helper', () => ({
  callerStaffRows: jest.fn(),
  caseScopeForRoleHolder: jest.fn(),
  caseStates: jest.fn(),
  investigationForSubject: jest.fn(),
  loadWorkspace: jest.fn(),
}));
jest.mock('./employment-case-role.guard', () => ({
  evaluateCaseRole: jest.fn(),
  requireCurrentCaseRole: jest.fn(),
}));

const h = helper as jest.Mocked<typeof helper>;
const g = guard as jest.Mocked<typeof guard>;
const T = 'tenant-1';
const ORG = 'org-1';
const scope = { tenantId: T, organizationId: ORG };

function setup() {
  const tx = {
    employment_evidence_items: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    employment_investigations: { findFirst: jest.fn().mockResolvedValue(null) },
    employment_complaints: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, svc: new EmploymentCaseWorkspaceService(prisma as never) };
}
const notFound = { code: 'EMPLOYMENT.RECORD.NOT_FOUND' };

beforeEach(() => jest.resetAllMocks());

describe('workspace', () => {
  it('answers 404 when the caller holds no role in the case', async () => {
    const { svc } = setup();
    h.caseScopeForRoleHolder.mockResolvedValue(null);
    await expect(svc.workspace('c1', T, 'u1')).rejects.toMatchObject({
      status: 404,
    });
    expect(g.requireCurrentCaseRole).not.toHaveBeenCalled();
  });

  it('loads sections for the current role, reading conflicts as 404', async () => {
    const { svc } = setup();
    h.caseScopeForRoleHolder.mockResolvedValue(scope);
    g.requireCurrentCaseRole.mockResolvedValue({
      role: { role: 'investigator' },
      complaint: {},
    } as never);
    h.loadWorkspace.mockResolvedValue({ id: 'c1' } as never);
    await expect(svc.workspace('c1', T, 'u1')).resolves.toEqual({ id: 'c1' });
    expect(g.requireCurrentCaseRole.mock.calls[0][5]).toBe('not_found');
    expect(h.loadWorkspace.mock.calls[0][3]).toBe('investigator');
  });

  it('answers 404 when the case vanished between role check and load', async () => {
    const { svc } = setup();
    h.caseScopeForRoleHolder.mockResolvedValue(scope);
    g.requireCurrentCaseRole.mockResolvedValue({
      role: { role: 'investigator' },
      complaint: {},
    } as never);
    h.loadWorkspace.mockResolvedValue(null);
    await expect(svc.workspace('c1', T, 'u1')).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('evidence', () => {
  const row = {
    id: 'e1',
    item_kind: 'DOC',
    evidence_version_ref: 'v',
    provenance_ref: 'p',
    disclosable_to_subject: true,
    recorded_by: 'rec-1',
    created_at: new Date('2026-01-01'),
  };

  it('a current role holder sees all items with the recorder', async () => {
    const { svc, tx } = setup();
    h.caseScopeForRoleHolder.mockResolvedValue(scope);
    g.evaluateCaseRole.mockResolvedValue({
      status: 'current',
      role: {
        id: 'role-1',
        complaint_id: 'c1',
        principal_id: 'u1',
        role: 'investigator',
        created_at: new Date('2026-01-01'),
        revoked_at: null,
      },
      complaint: { id: 'c1', complainant_staff_id: 'staff-c' },
    });
    tx.employment_investigations.findFirst.mockResolvedValue({ id: 'inv-1' });
    tx.employment_evidence_items.findMany.mockResolvedValue([row]);
    tx.employment_evidence_items.count.mockResolvedValue(1);
    const out = await svc.evidence('c1', T, 'u1', {});
    expect(out.data).toEqual([row]);
    expect(
      tx.employment_evidence_items.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      organization_id: ORG,
      investigation_id: 'inv-1',
    });
    expect(tx.employment_evidence_items.findMany.mock.calls[0][0].take).toBe(
      26,
    );
  });

  it('a role holder with no investigation yet gets an empty page', async () => {
    const { svc, tx } = setup();
    h.caseScopeForRoleHolder.mockResolvedValue(scope);
    g.evaluateCaseRole.mockResolvedValue({
      status: 'current',
      role: {
        id: 'role-1',
        complaint_id: 'c1',
        principal_id: 'u1',
        role: 'investigator',
        created_at: new Date('2026-01-01'),
        revoked_at: null,
      },
      complaint: { id: 'c1', complainant_staff_id: 'staff-c' },
    });
    const out = await svc.evidence('c1', T, 'u1', { limit: 5 });
    expect(out).toMatchObject({ data: [], meta: { total: 0, limit: 5 } });
    expect(tx.employment_evidence_items.findMany).not.toHaveBeenCalled();
  });

  it('a conflicted role holder falls back to the subject path; subject sees disclosable items only, recorder hidden', async () => {
    const { svc, tx } = setup();
    h.caseScopeForRoleHolder.mockResolvedValue(scope);
    g.evaluateCaseRole.mockResolvedValue({
      status: 'conflicted',
      reason: 'subject',
    });
    h.investigationForSubject.mockResolvedValue({
      id: 'inv-2',
      organization_id: ORG,
    } as never);
    tx.employment_evidence_items.findMany.mockResolvedValue([row]);
    const out = await svc.evidence('c1', T, 'u1', { limit: 10 });
    expect(
      tx.employment_evidence_items.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      investigation_id: 'inv-2',
      disclosable_to_subject: true,
    });
    expect(out.data[0].recorded_by).toBeNull();
  });

  it('answers 404 to a caller who is neither role holder nor subject', async () => {
    const { svc } = setup();
    h.caseScopeForRoleHolder.mockResolvedValue(null);
    h.investigationForSubject.mockResolvedValue(null);
    await expect(svc.evidence('c1', T, 'u1', {})).rejects.toMatchObject(
      notFound,
    );
    expect(g.evaluateCaseRole).not.toHaveBeenCalled();
  });
});

describe('mine', () => {
  it('returns an empty page for a caller with no staff rows', async () => {
    const { svc, tx } = setup();
    h.callerStaffRows.mockResolvedValue([] as never);
    await expect(svc.mine(T, 'u1', {})).resolves.toMatchObject({
      data: [],
      meta: { total: 0, limit: 25 },
    });
    expect(tx.employment_complaints.findMany).not.toHaveBeenCalled();
  });

  it('lists only the caller own complaints with state, defaulting to received', async () => {
    const { svc, tx } = setup();
    h.callerStaffRows.mockResolvedValue([
      { id: 's1', organization_id: ORG },
      { id: 's2', organization_id: ORG },
    ] as never);
    tx.employment_complaints.findMany.mockResolvedValue([
      { id: 'c1', received_on: 'd1', created_at: new Date() },
      { id: 'c2', received_on: 'd2', created_at: new Date() },
    ]);
    tx.employment_complaints.count.mockResolvedValue(2);
    h.caseStates.mockResolvedValue(new Map([['c1', 'investigating']]));
    const out = await svc.mine(T, 'u1', { limit: 10 });
    expect(tx.employment_complaints.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      organization_id: { in: [ORG] },
      complainant_staff_id: { in: ['s1', 's2'] },
    });
    expect(out.data).toEqual([
      { id: 'c1', state: 'investigating', received_on: 'd1' },
      { id: 'c2', state: 'received', received_on: 'd2' },
    ]);
  });
});

describe('feature 16 investigation row, evidence access (US-16.3)', () => {
  it('feature 16 BP-EMPLOYMENT-INVESTIGATE-001 FR-011: evidence access is the minimum: a current case-role holder reads the case items, a conflicted holder or the subject reads only items disclosable to the subject with the recorder hidden, and anyone else gets not found', async () => {
    const row = {
      id: 'e1',
      item_kind: 'evidence',
      evidence_version_ref: 'v',
      provenance_ref: 'p',
      disclosable_to_subject: true,
      recorded_by: 'rec-1',
      created_at: new Date('2026-01-01'),
    };
    const holder = setup();
    h.caseScopeForRoleHolder.mockResolvedValue(scope);
    g.evaluateCaseRole.mockResolvedValue({
      status: 'current',
      role: {
        id: 'role-1',
        complaint_id: 'c1',
        principal_id: 'u1',
        role: 'investigator',
        created_at: new Date('2026-01-01'),
        revoked_at: null,
      },
      complaint: { id: 'c1', complainant_staff_id: 'staff-c' },
    });
    holder.tx.employment_investigations.findFirst.mockResolvedValue({
      id: 'inv-1',
    });
    holder.tx.employment_evidence_items.findMany.mockResolvedValue([row]);
    expect((await holder.svc.evidence('c1', T, 'u1', {})).data).toEqual([row]);

    const conflicted = setup();
    g.evaluateCaseRole.mockResolvedValue({
      status: 'conflicted',
      reason: 'subject',
    });
    h.investigationForSubject.mockResolvedValue({
      id: 'inv-1',
      organization_id: ORG,
    });
    conflicted.tx.employment_evidence_items.findMany.mockResolvedValue([row]);
    const out = await conflicted.svc.evidence('c1', T, 'u1', {});
    expect(
      conflicted.tx.employment_evidence_items.findMany.mock.calls[0][0].where,
    ).toMatchObject({ disclosable_to_subject: true });
    expect(out.data[0].recorded_by).toBeNull();

    const stranger = setup();
    h.caseScopeForRoleHolder.mockResolvedValue(null);
    h.investigationForSubject.mockResolvedValue(null);
    await expect(
      stranger.svc.evidence('c1', T, 'u1', {}),
    ).rejects.toMatchObject(notFound);
    expect(
      stranger.tx.employment_evidence_items.findMany,
    ).not.toHaveBeenCalled();
  });
});
