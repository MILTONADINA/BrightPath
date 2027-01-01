import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertAccommodationPartition } from './lms-accommodation-partition.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

const P = 'a0000000-0000-4000-8000-0000000acc01';

function tx(
  row: { id: string } | null,
  anyInScope: { id: string } | null = null,
) {
  const findFirst = jest
    .fn()
    .mockResolvedValueOnce(row)
    .mockResolvedValueOnce(anyInScope);
  return {
    client: {
      lms_accommodation_partitions: { findFirst },
      $queryRaw: jest.fn().mockResolvedValue([{ id: P }]),
    } as never,
    findFirst,
  };
}

describe('FR-004 accommodation partition pointer (feature 66 / 71)', () => {
  it('J146: refuses a partition when the latest decision no longer admits it', async () => {
    const db = {
      lms_accommodation_partitions: {
        findFirst: jest.fn().mockResolvedValue({ id: P }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    await expect(
      assertAccommodationPartition(db as never, 't-1', 'school-x', P),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('FR-004: a same-tenant, same-school partition id is accepted and the lookup is scoped', async () => {
    const { client, findFirst } = tx({ id: P });
    await expect(
      assertAccommodationPartition(client, 't-1', 'school-x', P),
    ).resolves.toBeUndefined();
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: P, tenant_id: 't-1', organization_id: 'school-x' },
      select: { id: true },
    });
  });

  it('FR-004: a tenant-only lookup cannot approve a partition without a leaf school', async () => {
    const { client, findFirst } = tx({ id: P });
    await expect(
      assertAccommodationPartition(client, 't-1', null, P),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst.mock.calls[0][0].where).toEqual({
      id: P,
      tenant_id: 't-1',
    });
  });

  it('FR-004: another tenant’s/school’s (or an unknown) partition id is refused 404 without an existence leak', async () => {
    const { client } = tx(null, { id: 'own-school-partition' });
    await expect(
      assertAccommodationPartition(client, 't-1', 'school-x', P),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('LB-07 gap: a school with no accommodation partition gets the typed 409 NOT_CONFIGURED, counted only in its own scope', async () => {
    const { client, findFirst } = tx(null, null);
    const err = await assertAccommodationPartition(
      client,
      't-1',
      'school-x',
      P,
    ).catch((e) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect(err).not.toBeInstanceOf(NotFoundException);
    expect(err.getStatus()).toBe(409);
    expect(err.getResponse()).toMatchObject({
      code: ErrorCode.LMS_ACCOMMODATION_POLICY_NOT_CONFIGURED,
    });
    expect(findFirst.mock.calls[1][0]).toEqual({
      where: { tenant_id: 't-1', organization_id: 'school-x' },
      select: { id: true },
    });
  });

  it('LB-07 gap: a tenant-scoped caller without a leaf school counts partitions by tenant only', async () => {
    const { client, findFirst } = tx(null, null);
    await expect(
      assertAccommodationPartition(client, 't-1', null, P),
    ).rejects.toBeInstanceOf(DomainException);
    expect(findFirst.mock.calls[1][0].where).toEqual({ tenant_id: 't-1' });
  });

  it('FR-004: an accepted partition id never runs the configuration count', async () => {
    const { client, findFirst } = tx({ id: P });
    await assertAccommodationPartition(client, 't-1', 'school-x', P);
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  it('FR-004: every provenance operation name is a distinct, non-blank lms.* name', () => {
    const names = Object.values(LMS_OPERATION);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^lms\.[a-z]+(\.[a-z]+)+$/);
  });
});
