import { NotFoundException } from '@nestjs/common';
import type { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { DenyAllPlacementGrantSource } from './tvet-placement-capability.guard';
import { PLACEMENT_CASES } from './tvet-placement-case-catalogue';
import { TvetPlacementCaseController } from './tvet-placement-case.controller';
import { TvetPlacementCaseService } from './tvet-placement-case.service';
import {
  ACTOR,
  CASE,
  ORG,
  PLACEMENT,
  TENANT,
  grantAll,
  harness,
  open,
} from './tvet-placement-case.spec-helper';

function readPrisma() {
  return {
    industry_attachments: {
      findFirst: jest.fn().mockResolvedValue({
        id: PLACEMENT,
        status: 'ongoing',
        placement_version: 3,
        students: { organization_id: ORG },
      }),
    },
    placement_cases: { findMany: jest.fn(), findFirst: jest.fn() },
  };
}
const audit = {} as AuditService;
const svc = (p: unknown, grants = grantAll) =>
  new TvetPlacementCaseService(p as PrismaService, audit, grants);

describe('TvetPlacementCaseService reads', () => {
  it('returns the closed catalogue', () => {
    expect(svc(readPrisma()).catalogue()).toBe(PLACEMENT_CASES);
  });

  it('lists a keyset page scoped to the placement school, with next cursor', async () => {
    const p = readPrisma();
    p.placement_cases.findMany.mockResolvedValue([
      { id: 'c3' },
      { id: 'c2' },
      { id: 'c1' },
    ]);
    const res = await svc(p).list(PLACEMENT, TENANT, ACTOR, {
      limit: 2,
      cursor: 'c4',
    } as never);
    expect(res).toEqual({
      data: [{ id: 'c3' }, { id: 'c2' }],
      next_cursor: 'c2',
    });
    expect(p.placement_cases.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: ORG,
          placement_id: PLACEMENT,
        },
        take: 3,
        cursor: { id: 'c4' },
        skip: 1,
      }),
    );
  });

  it('defaults the page size, caps it at 100 and ends without a cursor', async () => {
    const p = readPrisma();
    p.placement_cases.findMany.mockResolvedValue([{ id: 'c1' }]);
    const res = await svc(p).list(PLACEMENT, TENANT, ACTOR, {} as never);
    expect(res).toEqual({ data: [{ id: 'c1' }], next_cursor: null });
    expect(p.placement_cases.findMany.mock.calls[0][0]).toMatchObject({
      take: 21,
    });
    expect(p.placement_cases.findMany.mock.calls[0][0]).not.toHaveProperty(
      'cursor',
    );
    await svc(p).list(PLACEMENT, TENANT, ACTOR, { limit: 1000 } as never);
    expect(p.placement_cases.findMany.mock.calls[1][0]).toMatchObject({
      take: 101,
    });
  });

  it('applies the actor organization scope to the placement lookup', async () => {
    const p = readPrisma();
    p.industry_attachments.findFirst.mockResolvedValue(null);
    await expect(
      svc(p).list(PLACEMENT, TENANT, ACTOR, {} as never, {
        tenantWide: false,
        organizationIds: ['org-9'],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      p.industry_attachments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: PLACEMENT, tenant_id: TENANT });
    expect(p.placement_cases.findMany).not.toHaveBeenCalled();
  });

  it('denies a list without the read capability', async () => {
    const p = readPrisma();
    await expect(
      svc(p, new DenyAllPlacementGrantSource()).list(
        PLACEMENT,
        TENANT,
        ACTOR,
        {} as never,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_CAPABILITY_UNGRANTED,
    });
    expect(p.placement_cases.findMany).not.toHaveBeenCalled();
  });

  it('reads one case with its bounded route history', async () => {
    const p = readPrisma();
    const row = { id: CASE, routes: [] };
    p.placement_cases.findFirst
      .mockResolvedValueOnce({ placement_id: PLACEMENT, organization_id: ORG })
      .mockResolvedValueOnce(row);
    await expect(svc(p).read(CASE, TENANT, ACTOR)).resolves.toBe(row);
    expect(p.placement_cases.findFirst.mock.calls[1][0]).toMatchObject({
      where: { id: CASE, tenant_id: TENANT, organization_id: ORG },
      include: { routes: { take: 100 } },
    });
  });

  it('answers not-found for an unknown case, a cross-school case or a vanished row', async () => {
    const p = readPrisma();
    p.placement_cases.findFirst.mockResolvedValueOnce(null);
    await expect(svc(p).read(CASE, TENANT, ACTOR)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    p.placement_cases.findFirst.mockResolvedValueOnce({
      placement_id: PLACEMENT,
      organization_id: 'org-2',
    });
    await expect(svc(p).read(CASE, TENANT, ACTOR)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    p.placement_cases.findFirst
      .mockResolvedValueOnce({ placement_id: PLACEMENT, organization_id: ORG })
      .mockResolvedValueOnce(null);
    await expect(svc(p).read(CASE, TENANT, ACTOR)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('opens and routes through the service', async () => {
    const h = harness();
    const s = new TvetPlacementCaseService(h.prisma, h.audit, grantAll);
    const row = await s.open(PLACEMENT, TENANT, ACTOR, open());
    expect(row).toMatchObject({ kind: 'employer_outage', state: 'open' });
    const route = await s.route(CASE, TENANT, ACTOR, {
      intent_id: 'intent-route-1',
      route: PLACEMENT_CASES.find((c) => c.kind === 'employer_outage')!
        .recoveryRoutes[0],
      base_case_version: 1,
      reason: 'Agreed with employer',
    } as never);
    expect(route).toBeDefined();
    expect(h.routes).toHaveLength(1);
  });
});

describe('TvetPlacementCaseController', () => {
  const req = {
    user: { sub: ACTOR, tenant_id: TENANT },
    authorizedRoleRows: [{ role: 'admin', organization_id: ORG }],
  } as unknown as Request;
  const scope = { tenantWide: false, organizationIds: [ORG] };

  it('delegates every route with tenant, actor and organization scope', async () => {
    const cases = {
      catalogue: jest.fn().mockReturnValue(PLACEMENT_CASES),
      open: jest.fn().mockResolvedValue('o'),
      list: jest.fn().mockResolvedValue('l'),
      read: jest.fn().mockResolvedValue('r'),
      route: jest.fn().mockResolvedValue('rt'),
    };
    const c = new TvetPlacementCaseController(cases as never);
    expect(c.catalogue()).toBe(PLACEMENT_CASES);
    const dto = open();
    await expect(c.open(PLACEMENT, dto, req as never)).resolves.toBe('o');
    expect(cases.open).toHaveBeenCalledWith(
      PLACEMENT,
      TENANT,
      ACTOR,
      dto,
      scope,
    );
    await c.list(PLACEMENT, {} as never, req as never);
    expect(cases.list).toHaveBeenCalledWith(
      PLACEMENT,
      TENANT,
      ACTOR,
      {},
      scope,
    );
    await c.read(CASE, req as never);
    expect(cases.read).toHaveBeenCalledWith(CASE, TENANT, ACTOR, scope);
    await c.route(CASE, {} as never, req as never);
    expect(cases.route).toHaveBeenCalledWith(CASE, TENANT, ACTOR, {}, scope);
  });

  it('rejects a request without tenant or actor', () => {
    const c = new TvetPlacementCaseController({ read: jest.fn() } as never);
    expect(() => c.read(CASE, { user: { sub: ACTOR } } as never)).toThrow();
    expect(() =>
      c.read(CASE, { user: { tenant_id: TENANT } } as never),
    ).toThrow();
  });
});
