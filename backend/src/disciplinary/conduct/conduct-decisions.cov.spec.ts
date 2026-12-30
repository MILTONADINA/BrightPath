import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
jest.mock('./conduct-case-scope.helper', () => ({
  assertConductCaseInActorSchool: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./conduct-conflict-gate', () => ({
  assertConflictCleared: jest.fn().mockResolvedValue(undefined),
}));

import { Prisma } from '@prisma/client';
import { ConductAllegationDecisionService } from './conduct-allegation-decision.service';
import { ConductAppealDecisionService } from './conduct-appeal-decision.service';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('u', {
    code: 'P2002',
    clientVersion: 'x',
  });
const dto: any = {
  allegation_id: 'al1',
  intent_id: 'i1',
  decision: 'substantiated',
  reasons: 'because',
  proof_standard_met: true,
};

describe('ConductAllegationDecisionService edge paths', () => {
  function build(over: Record<string, any> = {}) {
    const tx: any = {
      conduct_hearing_allegation_decisions: {
        create: jest.fn().mockResolvedValue({ id: 'd1' }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    const prisma: any = {
      disciplinary_hearings: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            'hearing' in over
              ? over.hearing
              : { incident_id: 'inc', is_final: false },
          ),
      },
      conduct_allegations: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'al1', organization_id: 'org' }),
      },
      conduct_hearing_allegation_decisions: {
        findFirst: jest.fn().mockResolvedValue(over.replay ?? null),
      },
      $transaction: jest.fn(async (fn: any) => fn(tx)),
    };
    const policies: any = {
      activeForSchool: jest
        .fn()
        .mockResolvedValue({ id: 'pol', proof_standard: 'balance' }),
    };
    return {
      tx,
      prisma,
      service: new ConductAllegationDecisionService(prisma, policies),
    };
  }

  it('404s an unknown hearing in the caller tenant and reads nothing else', async () => {
    const { service, prisma } = build({ hearing: null });
    await expect(service.record('tn', 'actor', 'h1', dto)).rejects.toThrow(
      'Hearing not found',
    );
    expect(
      prisma.disciplinary_hearings.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'h1', tenant_id: 'tn' });
    expect(prisma.conduct_allegations.findFirst).not.toHaveBeenCalled();
  });

  it('refuses an intent reused with a different request and writes nothing', async () => {
    const { service, tx } = build({
      replay: { id: 'old', request_digest: 'different' },
    });
    await expect(service.record('tn', 'actor', 'h1', dto)).rejects.toThrow(
      'intent_id was already used',
    );
    expect(
      tx.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('rethrows a non-unique transaction failure unchanged', async () => {
    const { service, prisma } = build();
    const boom = new Error('db down');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(service.record('tn', 'actor', 'h1', dto)).rejects.toBe(boom);
  });

  it('reports an already-decided allegation on a unique violation', async () => {
    const { service, prisma } = build();
    prisma.$transaction.mockRejectedValue(unique());
    await expect(service.record('tn', 'actor', 'h1', dto)).rejects.toThrow(
      'already has a decision',
    );
  });
});

describe('ConductAppealDecisionService edge paths', () => {
  const appeal = {
    id: 'ap1',
    organization_id: 'org',
    hearing_id: 'h1',
    behavior_incident_id: 'inc',
    appellant_user_id: 'appellant',
  };
  function build(over: Record<string, any> = {}) {
    const tx: any = {
      conduct_appeal_decisions: {
        create: jest.fn().mockResolvedValue({ id: 'd1', outcome: 'upheld' }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    const prisma: any = {
      conduct_appeals: {
        findFirst: jest
          .fn()
          .mockResolvedValue('appeal' in over ? over.appeal : appeal),
      },
      disciplinary_hearings: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            'hearing' in over ? over.hearing : { presided_by: 'other' },
          ),
      },
      behavior_incidents: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            'incident' in over ? over.incident : { reported_by: 'reporter' },
          ),
      },
      public_users: { findFirst: jest.fn().mockResolvedValue({ id: 'actor' }) },
      conduct_conflict_checks: {
        findFirst: jest.fn().mockResolvedValue({ conflict_declared: false }),
      },
      $transaction: jest.fn(async (fn: any) => fn(tx)),
    };
    return { tx, prisma, service: new ConductAppealDecisionService(prisma) };
  }
  const decide: any = { outcome: 'upheld', reasons: 'sound reasons' };

  it('404s an unknown appeal', async () => {
    const { service, prisma } = build({ appeal: null });
    await expect(service.decide('tn', 'actor', 'ap1', decide)).rejects.toThrow(
      'Appeal not found',
    );
    expect(prisma.conduct_appeals.findFirst.mock.calls[0][0].where).toEqual({
      id: 'ap1',
      tenant_id: 'tn',
    });
  });

  it('404s when the hearing or incident behind the appeal is missing', async () => {
    await expect(
      build({ hearing: null }).service.decide('tn', 'actor', 'ap1', decide),
    ).rejects.toThrow('Appeal not found');
    await expect(
      build({ incident: null }).service.decide('tn', 'actor', 'ap1', decide),
    ).rejects.toThrow('Appeal not found');
  });

  it('refuses an eligible reviewer who gives no reasons, before any write', async () => {
    const { service, tx } = build();
    await expect(
      service.decide('tn', 'actor', 'ap1', { ...decide, reasons: '  ' }),
    ).rejects.toMatchObject({
      response: expect.anything(),
    });
    expect(tx.conduct_appeal_decisions.create).not.toHaveBeenCalled();
  });

  it('decides under the appeal school, audited, and rethrows other write failures', async () => {
    const ok = build();
    await expect(
      ok.service.decide('tn', 'actor', 'ap1', decide),
    ).resolves.toEqual({ id: 'd1', appeal_id: 'ap1', outcome: 'upheld' });
    expect(ok.tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 'tn',
      school_id: 'org',
      action: 'conduct.appeal.decided',
    });
    const bad = build();
    const boom = new Error('db down');
    bad.prisma.$transaction.mockRejectedValue(boom);
    await expect(bad.service.decide('tn', 'actor', 'ap1', decide)).rejects.toBe(
      boom,
    );
  });
});

import { ConductAppealService } from './conduct-appeal.service';

describe('ConductAppealService.file edge paths', () => {
  const finalHearing = {
    id: 'h1',
    incident_id: 'inc',
    decision: 'substantiated',
    is_final: true,
    finalized_at: new Date('2026-01-01'),
  };
  function build(over: Record<string, any> = {}) {
    const tx: any = {
      conduct_appeals: { create: jest.fn().mockResolvedValue({ id: 'a1' }) },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    const prisma: any = {
      disciplinary_hearings: {
        findFirst: jest
          .fn()
          .mockResolvedValue('hearing' in over ? over.hearing : finalHearing),
      },
      behavior_incidents: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            'incident' in over
              ? over.incident
              : { id: 'inc', student_id: 's1' },
          ),
      },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            'student' in over
              ? over.student
              : { id: 's1', organization_id: 'org' },
          ),
      },
      conduct_appeals: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(async (fn: any) => fn(tx)),
    };
    const policies: any = {
      activeForSchool: jest
        .fn()
        .mockResolvedValue({ id: 'pol', appeal_window_days: 30 }),
    };
    return { tx, prisma, service: new ConductAppealService(prisma, policies) };
  }
  const fileDto: any = { intent_id: 'i1', channel_available: true };
  const now = new Date('2026-01-10');

  it('404s with the same hearing message when the incident or student is gone, scoped to the tenant', async () => {
    const a = build({ incident: null });
    await expect(
      a.service.file('tn', 'actor', 'h1', fileDto, now),
    ).rejects.toThrow('Hearing not found');
    expect(
      a.prisma.behavior_incidents.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: 'tn', deleted_at: null });
    const b = build({ student: null });
    await expect(
      b.service.file('tn', 'actor', 'h1', fileDto, now),
    ).rejects.toThrow('Hearing not found');
    expect(b.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a final hearing that has no recorded finalization instant rather than guessing', async () => {
    const { service, prisma } = build({
      hearing: { ...finalHearing, finalized_at: null },
    });
    await expect(
      service.file('tn', 'actor', 'h1', fileDto, now),
    ).rejects.toBeDefined();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('maps a unique violation to the reused-intent conflict and rethrows other errors', async () => {
    const a = build();
    a.prisma.$transaction.mockRejectedValue(unique());
    await expect(
      a.service.file('tn', 'actor', 'h1', fileDto, now),
    ).rejects.toThrow('intent_id was already used');
    const b = build();
    const boom = new Error('db down');
    b.prisma.$transaction.mockRejectedValue(boom);
    await expect(
      b.service.file('tn', 'actor', 'h1', fileDto, now),
    ).rejects.toBe(boom);
  });
});
