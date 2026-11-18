import { BadRequestException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { TvetCompetencyAttemptsController } from './tvet-competency-attempts.controller';
import { TvetCompetencyAwardsController } from './tvet-competency-awards.controller';
import { TvetCompetencyProgrammesController } from './tvet-competency-programmes.controller';
import { TvetCompetencyUnitsController } from './tvet-competency-units.controller';

const req = {
  user: { sub: 'user-1', tenant_id: 't1' },
  authorizedRoles: ['tvet_registrar'],
  authorizedRoleRows: [
    { role: 'tvet_registrar', organization_id: 'org-1' },
    { role: 'tvet_registrar', organization_id: 'org-2' },
  ],
} as unknown as AuthenticatedRequest;

const expectedActor = {
  userId: 'user-1',
  roles: ['tvet_registrar'],
  scope: { tenantWide: false, organizationIds: ['org-1', 'org-2'] },
};
const dto = { organization_id: 'org-1' } as never;
const ok = () => jest.fn().mockResolvedValue({ ok: true });

describe('feature-91 competency controllers', () => {
  it('units: derives tenant/actor and validates the unit key', async () => {
    const service = { createVersion: ok(), listVersions: ok() };
    const c = new TvetCompetencyUnitsController(service as never);
    await expect(c.createVersion('U-1.a', dto, req)).resolves.toEqual({
      ok: true,
    });
    expect(service.createVersion).toHaveBeenCalledWith(
      't1',
      'U-1.a',
      dto,
      expectedActor,
    );
    await c.listUnitVersions('U1', dto, req);
    expect(service.listVersions).toHaveBeenLastCalledWith(
      't1',
      'U1',
      dto,
      expectedActor,
    );
    await c.listVersions(dto, req);
    expect(service.listVersions).toHaveBeenLastCalledWith(
      't1',
      null,
      dto,
      expectedActor,
    );
    expect(() => c.createVersion('../x', dto, req)).toThrow(
      BadRequestException,
    );
    expect(service.createVersion).toHaveBeenCalledTimes(1);
  });

  it('falls back to userRoles and fails closed without role rows', async () => {
    const service = { createVersion: ok(), listVersions: ok() };
    const c = new TvetCompetencyUnitsController(service as never);
    await c.listVersions(dto, {
      user: { sub: 'user-1', tenant_id: 't1' },
      userRoles: ['teacher'],
    } as unknown as AuthenticatedRequest);
    expect(service.listVersions).toHaveBeenCalledWith('t1', null, dto, {
      userId: 'user-1',
      roles: ['teacher'],
      scope: { tenantWide: false, organizationIds: [] },
    });
    await c.listVersions(dto, {
      user: { sub: 'user-1', tenant_id: 't1' },
    } as unknown as AuthenticatedRequest);
    expect(service.listVersions.mock.calls[1][3].roles).toEqual([]);
  });

  it('rejects a request with no tenant or actor', () => {
    const c = new TvetCompetencyUnitsController({
      listVersions: ok(),
    } as never);
    expect(() =>
      c.listVersions(dto, { user: { sub: 'u' } } as AuthenticatedRequest),
    ).toThrow();
    expect(() =>
      c.listVersions(dto, {
        user: { tenant_id: 't1' },
      } as unknown as AuthenticatedRequest),
    ).toThrow();
  });

  it('attempts: delegates open, record and approve', async () => {
    const attempts = { openAttempt: ok() };
    const outcomes = { recordOutcome: ok() };
    const accommodations = { approveAccommodation: ok() };
    const c = new TvetCompetencyAttemptsController(
      attempts as never,
      outcomes as never,
      accommodations as never,
    );
    await c.openAttempt('stu-1', 'U1', dto, req);
    expect(attempts.openAttempt).toHaveBeenCalledWith(
      't1',
      'stu-1',
      'U1',
      dto,
      expectedActor,
    );
    expect(() => c.openAttempt('stu-1', 'bad key', dto, req)).toThrow(
      BadRequestException,
    );
    await c.recordOutcome('att-1', dto, req);
    expect(outcomes.recordOutcome).toHaveBeenCalledWith(
      't1',
      'att-1',
      dto,
      expectedActor,
    );
    await c.approveAccommodation(dto, req);
    expect(accommodations.approveAccommodation).toHaveBeenCalledWith(
      't1',
      dto,
      expectedActor,
    );
  });

  it('awards: delegates progress, eligibility and decisions', async () => {
    const progress = { progress: ok(), eligibility: ok() };
    const awards = { decide: ok() };
    const c = new TvetCompetencyAwardsController(
      progress as never,
      awards as never,
    );
    await c.getProgress('stu-1', dto, req);
    expect(progress.progress).toHaveBeenCalledWith(
      't1',
      'stu-1',
      dto,
      expectedActor,
    );
    await c.getEligibility('stu-1', dto, req);
    expect(progress.eligibility).toHaveBeenCalledWith(
      't1',
      'stu-1',
      dto,
      expectedActor,
    );
    await c.decide('stu-1', dto, req);
    expect(awards.decide).toHaveBeenCalledWith(
      't1',
      'stu-1',
      dto,
      expectedActor,
    );
  });

  it('programmes: delegates reference creation', async () => {
    const service = { createProgrammeReference: ok() };
    const c = new TvetCompetencyProgrammesController(service as never);
    await c.createReference('p1', dto, req);
    expect(service.createProgrammeReference).toHaveBeenCalledWith(
      't1',
      'p1',
      dto,
      expectedActor,
    );
  });
});
