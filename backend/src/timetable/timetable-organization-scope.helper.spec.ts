import { NotFoundException } from '@nestjs/common';
import {
  classSectionOrganizationWhere,
  resolveTimetableTargetOrganization,
  subjectOrganizationWhere,
} from './timetable-organization-scope.helper';
import * as scopeHelper from '../common/organization-scope.helper';

jest.mock('../common/organization-scope.helper', () => ({
  assertScopeCoversOrganization: jest.fn(),
  resolveActorCapabilityOrganizationScope: jest.fn(),
}));

describe('timetable-organization-scope.helper', () => {
  const findFirst = jest.fn();
  const prisma = { timetables: { findFirst } } as never;
  const scoped = { tenantWide: false, organizationIds: ['o1', 'o2'] } as never;
  beforeEach(() => jest.resetAllMocks());

  it('resolves the timetable school after checking the actor scope covers it', async () => {
    (
      scopeHelper.resolveActorCapabilityOrganizationScope as jest.Mock
    ).mockResolvedValue(scoped);
    findFirst.mockResolvedValue({ organization_id: 'o1' });
    await expect(
      resolveTimetableTargetOrganization(prisma, 'tt1', 't1', 'a1', ['admin']),
    ).resolves.toBe('o1');
    expect(
      scopeHelper.resolveActorCapabilityOrganizationScope,
    ).toHaveBeenCalledWith(prisma, 't1', 'a1', ['admin']);
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'tt1', tenant_id: 't1' },
      select: { organization_id: true },
    });
    expect(scopeHelper.assertScopeCoversOrganization).toHaveBeenCalledWith(
      scoped,
      'o1',
      'this timetable school',
    );
  });

  it('404s a timetable outside the tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      resolveTimetableTargetOrganization(prisma, 'tt1', 't1', 'a1', []),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(scopeHelper.assertScopeCoversOrganization).not.toHaveBeenCalled();
  });

  it('propagates a scope denial', async () => {
    findFirst.mockResolvedValue({ organization_id: 'o9' });
    (scopeHelper.assertScopeCoversOrganization as jest.Mock).mockImplementation(
      () => {
        throw new Error('denied');
      },
    );
    await expect(
      resolveTimetableTargetOrganization(prisma, 'tt1', 't1', 'a1', []),
    ).rejects.toThrow('denied');
  });

  it('builds class-section predicates only for school-limited actors', () => {
    expect(
      classSectionOrganizationWhere({
        tenantWide: true,
        organizationIds: [],
      } as never),
    ).toEqual({});
    expect(classSectionOrganizationWhere(scoped)).toEqual({
      OR: [
        { classes: { organization_id: { in: ['o1', 'o2'] } } },
        { programs: { organization_id: { in: ['o1', 'o2'] } } },
      ],
    });
  });

  it('builds subject predicates that still admit unassigned departments', () => {
    expect(
      subjectOrganizationWhere({
        tenantWide: true,
        organizationIds: [],
      } as never),
    ).toEqual({});
    expect(subjectOrganizationWhere(scoped)).toEqual({
      OR: [
        { department_id: null },
        { departments: { organization_id: { in: ['o1', 'o2'] } } },
      ],
    });
  });
});
