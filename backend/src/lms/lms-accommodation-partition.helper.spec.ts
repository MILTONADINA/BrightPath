import { NotFoundException } from '@nestjs/common';
import { assertAccommodationPartition } from './lms-accommodation-partition.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

const P = 'a0000000-0000-4000-8000-0000000acc01';

function tx(row: { id: string } | null) {
  const findFirst = jest.fn().mockResolvedValue(row);
  return {
    client: { lms_accommodation_partitions: { findFirst } } as never,
    findFirst,
  };
}

describe('FR-004 accommodation partition pointer (feature 66 / 71)', () => {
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

  it('FR-004: a tenant-scoped row without a leaf school is scoped by tenant only', async () => {
    const { client, findFirst } = tx({ id: P });
    await assertAccommodationPartition(client, 't-1', null, P);
    expect(findFirst.mock.calls[0][0].where).toEqual({
      id: P,
      tenant_id: 't-1',
    });
  });

  it('FR-004: another tenant’s (or an unknown) partition id is refused without an existence leak', async () => {
    const { client } = tx(null);
    await expect(
      assertAccommodationPartition(client, 't-1', 'school-x', P),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-004: every provenance operation name is a distinct, non-blank lms.* name', () => {
    const names = Object.values(LMS_OPERATION);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^lms\.[a-z]+(\.[a-z]+)+$/);
  });
});
