import {
  liveGuardianLinkWhere,
  liveParentLearnerIds,
  narrowGuardianDerivedPaymentStudentIds,
  parentPayerObligationView,
  parentReadOrganizationIds,
} from './parents-live-learners.helper';
import * as live from '../identity/learner-relationship-live-set.helper';
import * as payer from '../identity/learner-relationship-payer-items.helper';

jest.mock('../identity/learner-relationship-live-set.helper', () => ({
  identityRelationshipsEnabled: jest.fn(),
  resolveLiveLearnerSet: jest.fn(),
  resolvePrincipalParties: jest.fn(),
}));
jest.mock('../identity/learner-relationship-payer-items.helper', () => ({
  resolvePayerObligationItems: jest.fn(),
}));

const enabled = live.identityRelationshipsEnabled as jest.Mock;
const resolveSet = live.resolveLiveLearnerSet as jest.Mock;
const resolveParties = live.resolvePrincipalParties as jest.Mock;

describe('parents-live-learners.helper', () => {
  const findMany = jest.fn();
  const reader = { organizations: { findMany } } as never;
  beforeEach(() => {
    jest.resetAllMocks();
    resolveParties.mockResolvedValue(['party-1']);
  });

  it('parentReadOrganizationIds copies an explicit school list without querying', async () => {
    const input = ['o1', 'o2'];
    const out = await parentReadOrganizationIds(reader, 't1', input);
    expect(out).toEqual(['o1', 'o2']);
    expect(out).not.toBe(input);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('parentReadOrganizationIds enumerates the tenant organizations for self access', async () => {
    findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    await expect(
      parentReadOrganizationIds(reader, 't1', undefined),
    ).resolves.toEqual(['a', 'b']);
    expect(findMany).toHaveBeenCalledWith({
      where: { tenant_id: 't1' },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: 500,
    });
  });

  it('liveParentLearnerIds resolves parties and schools then the live set', async () => {
    resolveSet.mockResolvedValue(['s1']);
    const at = new Date('2026-01-01');
    const out = await liveParentLearnerIds(
      reader,
      't1',
      'u1',
      ['o1'],
      'guardian',
      at,
    );
    expect(out).toEqual(['s1']);
    expect(resolveParties).toHaveBeenCalledWith(reader, 't1', 'u1');
    expect(resolveSet).toHaveBeenCalledWith(reader, {
      tenantId: 't1',
      organizationIds: ['o1'],
      parties: ['party-1'],
      purpose: 'guardian',
      at,
    });
  });

  it('liveParentLearnerIds defaults the evaluation time to now', async () => {
    resolveSet.mockResolvedValue([]);
    await liveParentLearnerIds(reader, 't1', 'u1', ['o1'], 'guardian');
    expect(resolveSet.mock.calls[0][1].at).toBeInstanceOf(Date);
  });

  describe('liveGuardianLinkWhere', () => {
    it('returns an empty fragment when the flag is off', async () => {
      enabled.mockReturnValue(false);
      await expect(
        liveGuardianLinkWhere(reader, 't1', 'u1', ['o1'], {}),
      ).resolves.toEqual({});
      expect(resolveSet).not.toHaveBeenCalled();
    });
    it('restricts to the live guardian learners when the flag is on, even if empty', async () => {
      enabled.mockReturnValue(true);
      resolveSet.mockResolvedValue([]);
      await expect(
        liveGuardianLinkWhere(reader, 't1', 'u1', ['o1'], {}),
      ).resolves.toEqual({
        student_id: { in: [] },
      });
      expect(resolveSet.mock.calls[0][1].purpose).toBe('guardian');
    });
  });

  describe('narrowGuardianDerivedPaymentStudentIds', () => {
    it('returns a copy unchanged when the flag is off', async () => {
      enabled.mockReturnValue(false);
      const input = ['s1', 's2'];
      const out = await narrowGuardianDerivedPaymentStudentIds(
        reader,
        't1',
        'u1',
        input,
        {},
      );
      expect(out).toEqual(input);
      expect(out).not.toBe(input);
    });
    it('returns empty without a lookup for an empty input', async () => {
      enabled.mockReturnValue(true);
      await expect(
        narrowGuardianDerivedPaymentStudentIds(reader, 't1', 'u1', [], {}),
      ).resolves.toEqual([]);
      expect(resolveSet).not.toHaveBeenCalled();
    });
    it('keeps only learners with a live payer relationship', async () => {
      enabled.mockReturnValue(true);
      findMany.mockResolvedValue([{ id: 'o1' }]);
      resolveSet.mockResolvedValue(['s2']);
      const out = await narrowGuardianDerivedPaymentStudentIds(
        reader,
        't1',
        'u1',
        ['s1', 's2'],
        {},
      );
      expect(out).toEqual(['s2']);
      expect(resolveSet.mock.calls[0][1]).toMatchObject({
        purpose: 'payer',
        organizationIds: ['o1'],
      });
    });
  });

  describe('parentPayerObligationView', () => {
    it('returns null when the flag is off', async () => {
      enabled.mockReturnValue(false);
      await expect(
        parentPayerObligationView(reader as never, 't1', 'u1', ['o1'], {}, {}),
      ).resolves.toBeNull();
    });
    it('forwards parties, schools and options to the payer resolver', async () => {
      enabled.mockReturnValue(true);
      const view = { items: [] };
      (payer.resolvePayerObligationItems as jest.Mock).mockResolvedValue(view);
      const at = new Date('2026-02-02');
      const env = { X: 'y' };
      const out = await parentPayerObligationView(
        reader as never,
        't1',
        'u1',
        ['o1'],
        { invoiceIds: ['i1'], cursor: 'c', at },
        env,
      );
      expect(out).toBe(view);
      expect(payer.resolvePayerObligationItems).toHaveBeenCalledWith(
        reader,
        {
          tenantId: 't1',
          organizationIds: ['o1'],
          parties: ['party-1'],
          invoiceIds: ['i1'],
          cursor: 'c',
          at,
        },
        env,
      );
    });
    it('works with default options', async () => {
      enabled.mockReturnValue(true);
      (payer.resolvePayerObligationItems as jest.Mock).mockResolvedValue({
        items: [],
      });
      await parentPayerObligationView(
        reader as never,
        't1',
        'u1',
        ['o1'],
        undefined,
        {},
      );
      expect(
        (payer.resolvePayerObligationItems as jest.Mock).mock.calls[0][1]
          .invoiceIds,
      ).toBeUndefined();
    });
  });
});
