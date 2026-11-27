jest.mock('../../common/organization-scope.helper', () => ({
  ...jest.requireActual('../../common/organization-scope.helper'),
  resolveActorCapabilityOrganizationScope: jest
    .fn()
    .mockResolvedValue({ tenantWide: false, organizationIds: ['org'] }),
}));

import { Prisma } from '@prisma/client';
import { ConductConflictCheckService } from './conduct-conflict-check.service';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('u', {
    code: 'P2002',
    clientVersion: 'x',
  });
const dto: any = {
  incident_id: 'inc',
  person_user_id: 'p1',
  role: 'decision_maker',
  conflict_declared: false,
  intent_id: 'i1',
};
const existing = {
  id: 'c0',
  behavior_incident_id: 'inc',
  person_user_id: 'p1',
  role: 'decision_maker',
  conflict_declared: false,
};

function build(over: Record<string, any> = {}) {
  const tx: any = {
    conduct_conflict_checks: {
      create: jest.fn().mockResolvedValue({ id: 'c1' }),
    },
    audit_logs: { create: jest.fn() },
  };
  const findChecks = jest.fn().mockResolvedValue(null);
  const prisma: any = {
    behavior_incidents: {
      findFirst: jest.fn().mockResolvedValue({ id: 'inc', student_id: 's1' }),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          'student' in over ? over.student : { organization_id: 'org' },
        ),
    },
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'p1' }) },
    conduct_conflict_checks: { findFirst: findChecks },
    $transaction: jest.fn(async (fn: any) => fn(tx)),
  };
  return {
    tx,
    prisma,
    findChecks,
    service: new ConductConflictCheckService(prisma),
  };
}

describe('ConductConflictCheckService edge paths', () => {
  it('404s a case whose student has no school', async () => {
    const { service, prisma } = build({ student: { organization_id: null } });
    await expect(service.record('tn', 'actor', dto)).rejects.toThrow(
      'Case not found',
    );
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('replays the race winner for an identical intent after a unique violation', async () => {
    const { service, prisma, findChecks } = build();
    prisma.$transaction.mockRejectedValue(unique());
    findChecks.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    await expect(service.record('tn', 'actor', dto)).resolves.toEqual({
      id: 'c0',
      replayed: true,
    });
  });

  it('refuses the race winner when it was recorded for different content', async () => {
    const { service, prisma, findChecks } = build();
    prisma.$transaction.mockRejectedValue(unique());
    findChecks
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...existing, conflict_declared: true });
    await expect(service.record('tn', 'actor', dto)).rejects.toThrow(
      'already used for another conflict check',
    );
  });

  it('rethrows the unique violation when no winner can be found, and other errors unchanged', async () => {
    const a = build();
    const u = unique();
    a.prisma.$transaction.mockRejectedValue(u);
    await expect(a.service.record('tn', 'actor', dto)).rejects.toBe(u);
    const b = build();
    const boom = new Error('db down');
    b.prisma.$transaction.mockRejectedValue(boom);
    await expect(b.service.record('tn', 'actor', dto)).rejects.toBe(boom);
  });
});
