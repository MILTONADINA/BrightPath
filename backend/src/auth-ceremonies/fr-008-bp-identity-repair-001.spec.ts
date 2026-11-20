import { IdentityRepairService } from './identity-repair.service';
import {
  createIdentityDb,
  P1,
  REV,
  snapshotFor,
  T1,
  T2,
} from './identity-ceremony-db.spec-helper';

// FR-008 / BP-IDENTITY-REPAIR-001 through the real IdentityRepairService.

const build = () => {
  const h = createIdentityDb([
    { id: P1, tenant_id: T1 },
    { id: REV, tenant_id: T1 },
    { id: '30000000-0000-4000-8000-0000000000b9', tenant_id: T2 },
  ]);
  return { ...h, svc: new IdentityRepairService(h.prisma, h.authz) };
};
const move = { record_type: 'enrolment', record_id: 'rec-1', settled: false };
const plan = (over: Record<string, unknown> = {}) => ({
  evidence_refs: ['ev-1'],
  moves: [move],
  intent_id: 'intent-r-01',
  ...over,
});
const reviewer = () => snapshotFor(REV, ['identity.repair.split']);

describe('BP-IDENTITY-REPAIR-001 FR-008', () => {
  it('BP-IDENTITY-REPAIR-001 FR-008: records one evidenced case with per-record provenance and fences the source sessions', async () => {
    const h = build();
    const r = await h.svc.split(await reviewer(), P1, plan());
    expect(r.status).toBe('split_recorded');
    expect(h.db.cases).toEqual([
      expect.objectContaining({
        tenant: T1,
        source: P1,
        reviewer: REV,
        moves: [
          expect.objectContaining({
            recordType: 'enrolment',
            recordId: 'rec-1',
            settled: false,
          }),
        ],
      }),
    ]);
    expect(h.db.fenced).toEqual([P1]);
  });

  it('BP-IDENTITY-REPAIR-001 FR-008: a retry with the same intent returns the same case, no duplicate person or second fence', async () => {
    const h = build();
    const s = await reviewer();
    const a = await h.svc.split(s, P1, plan());
    const b = await h.svc.split(s, P1, plan());
    expect(b).toEqual(a);
    expect(h.db.cases).toHaveLength(1);
    expect(h.db.fenced).toEqual([P1]);
  });

  it('BP-IDENTITY-REPAIR-001 FR-008: the same intent with a different plan is refused, not silently applied', async () => {
    const h = build();
    const s = await reviewer();
    await h.svc.split(s, P1, plan());
    await expect(
      h.svc.split(s, P1, plan({ moves: [{ ...move, record_id: 'rec-2' }] })),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(h.db.cases).toHaveLength(1);
  });

  it('BP-IDENTITY-REPAIR-001 FR-008: settled history moves only with explicit reviewer approval', async () => {
    const h = build();
    const s = await reviewer();
    await expect(
      h.svc.split(s, P1, plan({ moves: [{ ...move, settled: true }] })),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.REFUSED' },
      details: { reason: 'SETTLED_HISTORY' },
    });
    expect(h.db.cases).toHaveLength(0);
    expect(h.db.fenced).toEqual([]);
    await h.svc.split(
      s,
      P1,
      plan({
        intent_id: 'intent-r-02',
        moves: [
          { ...move, settled: true, settled_reassignment_approved: true },
        ],
      }),
    );
    expect(h.db.cases[0].moves).toEqual([
      expect.objectContaining({
        settled: true,
        settledReassignmentApproved: true,
      }),
    ]);
  });

  it('BP-IDENTITY-REPAIR-001 FR-008: evidence, a non-empty plan and an independent reviewer are required', async () => {
    const h = build();
    const s = await reviewer();
    await expect(
      h.svc.split(s, P1, plan({ evidence_refs: [] })),
    ).rejects.toMatchObject({ details: { reason: 'EVIDENCE_REQUIRED' } });
    await expect(h.svc.split(s, P1, plan({ moves: [] }))).rejects.toMatchObject(
      { details: { reason: 'EMPTY_PLAN' } },
    );
    await expect(h.svc.split(s, REV, plan())).rejects.toMatchObject({
      details: { reason: 'SELF_REVIEW' },
    });
    expect(h.db.cases).toHaveLength(0);
    expect(h.db.txOpened).toBe(0);
  });

  it('BP-IDENTITY-REPAIR-001 FR-008: a source principal outside the reviewer tenant is refused without a case or fence', async () => {
    const h = build();
    await expect(
      h.svc.split(
        await reviewer(),
        '30000000-0000-4000-8000-0000000000b9',
        plan(),
      ),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.REFUSED' },
    });
    expect(h.db.cases).toHaveLength(0);
    expect(h.db.fenced).toEqual([]);
  });

  it('BP-IDENTITY-REPAIR-001 FR-008: without aal2 and the exact capability no split is recorded', async () => {
    const h = build();
    await expect(
      h.svc.split(
        await snapshotFor(REV, ['identity.repair.split'], {
          assurance: 'aal1',
        }),
        P1,
        plan(),
      ),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CAPABILITY.DENIED' },
    });
    await expect(
      h.svc.split(await snapshotFor(REV, ['identity.link']), P1, plan()),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CAPABILITY.DENIED' },
    });
    expect(h.db.cases).toHaveLength(0);
  });
});
