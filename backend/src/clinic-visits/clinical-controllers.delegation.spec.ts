import { ForbiddenException } from '@nestjs/common';
import { ClinicalController } from './clinical.controller';
import { ClinicalDetailController } from './clinical-detail.controller';
import * as helper from './clinical.helper';
import * as detail from './clinical-detail.helper';

const T = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const ID = '33333333-3333-4333-8333-333333333333';
const SCOPE = { tenantWide: false, organizationIds: ['s1'] };
const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { sub: ACTOR, tenant_id: T },
    organizationScope: SCOPE,
    ...over,
  }) as never;
const ctx = { tenantId: T, actorId: ACTOR, scope: SCOPE };

afterEach(() => jest.restoreAllMocks());

describe('ClinicalController', () => {
  const setup = () => {
    const encounters = { create: jest.fn().mockResolvedValue({ id: 'e1' }) };
    const prisma = {};
    const purposes = { purposeFor: jest.fn() };
    return {
      encounters,
      prisma,
      purposes,
      ctl: new ClinicalController(
        encounters as never,
        prisma as never,
        purposes as never,
      ),
    };
  };

  it('create requires an idempotency key (either header) and passes tenant, actor and scope', async () => {
    const { ctl, encounters } = setup();
    const dto = { marker: 'dto' } as never;
    await expect(ctl.create(dto, 'k1', undefined, req())).resolves.toEqual({
      id: 'e1',
    });
    expect(encounters.create).toHaveBeenCalledWith(T, ACTOR, SCOPE, dto);
    await ctl.create(dto, undefined, 'legacy-key', req());
    expect(encounters.create).toHaveBeenCalledTimes(2);
  });

  it('create refuses a request without an idempotency key before touching the service', () => {
    const { ctl, encounters } = setup();
    expect(() =>
      ctl.create({} as never, undefined, undefined, req()),
    ).toThrow();
    expect(encounters.create).not.toHaveBeenCalled();
  });

  it('listEncounters and listMedicationOrders read under the actor read context', async () => {
    const { ctl, prisma, purposes } = setup();
    const enc = jest
      .spyOn(helper, 'listClinicalEncounters')
      .mockResolvedValue({ data: ['enc'] } as never);
    const med = jest
      .spyOn(helper, 'listClinicalMedicationOrders')
      .mockResolvedValue({ data: ['med'] } as never);
    const q = { marker: 'q' } as never;
    await expect(ctl.listEncounters(q, req())).resolves.toEqual({
      data: ['enc'],
    });
    expect(enc).toHaveBeenCalledWith(prisma, purposes, ctx, q);
    await expect(ctl.listMedicationOrders(q, req())).resolves.toEqual({
      data: ['med'],
    });
    expect(med).toHaveBeenCalledWith(prisma, purposes, ctx, q);
  });

  it('reads refuse an unauthenticated request before reaching any read', () => {
    const { ctl } = setup();
    const enc = jest.spyOn(helper, 'listClinicalEncounters');
    expect(() =>
      ctl.listEncounters({} as never, { user: undefined } as never),
    ).toThrow(ForbiddenException);
    expect(enc).not.toHaveBeenCalled();
  });
});

describe('ClinicalDetailController', () => {
  const setup = () => {
    const prisma = {};
    const purposes = {};
    return {
      prisma,
      purposes,
      ctl: new ClinicalDetailController(prisma as never, purposes as never),
    };
  };

  it('reads an encounter and a medication order by id under the actor read context', async () => {
    const { ctl, prisma, purposes } = setup();
    const enc = jest
      .spyOn(detail, 'readClinicalEncounterDetail')
      .mockResolvedValue({ id: 'e1' } as never);
    const med = jest
      .spyOn(detail, 'readClinicalMedicationOrderDetail')
      .mockResolvedValue({ id: 'm1' } as never);
    const q = { marker: 'q' } as never;
    await expect(ctl.readEncounter(ID, q, req())).resolves.toEqual({
      id: 'e1',
    });
    expect(enc).toHaveBeenCalledWith(prisma, purposes, ctx, ID, q);
    await expect(ctl.readMedicationOrder(ID, q, req())).resolves.toEqual({
      id: 'm1',
    });
    expect(med).toHaveBeenCalledWith(prisma, purposes, ctx, ID, q);
  });

  it('refuses an unauthenticated request', () => {
    const { ctl } = setup();
    expect(() =>
      ctl.readEncounter(ID, {} as never, { user: undefined } as never),
    ).toThrow(ForbiddenException);
  });
});
