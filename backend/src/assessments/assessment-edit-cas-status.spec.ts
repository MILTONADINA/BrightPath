import { BadRequestException, ConflictException } from '@nestjs/common';
import { updateUnreleasedAssessment } from './assessment-edit-cas';

function client(opts: {
  updated?: unknown[];
  latest?: { status: string | null } | null;
}) {
  const updateManyAndReturn = jest.fn().mockResolvedValue(opts.updated ?? []);
  const findFirst = jest.fn().mockResolvedValue(opts.latest ?? null);
  return {
    prisma: { assessments: { updateManyAndReturn, findFirst } } as never,
    updateManyAndReturn,
    findFirst,
  };
}

describe('updateUnreleasedAssessment: expectedStatus compare-and-set (INV-AUTHZ-023)', () => {
  it('pins the write to the source status the transition was validated against', async () => {
    const c = client({ updated: [{ id: 'a1' }] });
    await updateUnreleasedAssessment(
      c.prisma,
      'a1',
      't1',
      { status: 'released' },
      undefined,
      'draft',
    );
    expect(c.updateManyAndReturn.mock.calls[0][0].where).toMatchObject({
      id: 'a1',
      tenant_id: 't1',
      status: 'draft',
    });
  });

  it('a null expected status pins the write to status = null', async () => {
    const c = client({ updated: [{ id: 'a1' }] });
    await updateUnreleasedAssessment(c.prisma, 'a1', 't1', {}, undefined, null);
    expect(c.updateManyAndReturn.mock.calls[0][0].where.status).toBeNull();
  });

  it('reports a concurrent status change as a retryable conflict', async () => {
    const c = client({ updated: [], latest: { status: 'verified' } });
    await expect(
      updateUnreleasedAssessment(
        c.prisma,
        'a1',
        't1',
        { status: 'released' },
        undefined,
        'draft',
      ),
    ).rejects.toThrow(ConflictException);
    expect(c.findFirst).toHaveBeenCalledWith({
      where: { id: 'a1', tenant_id: 't1' },
      select: { status: true },
    });
  });

  it('treats a persisted null status as equal to an expected null (no false conflict)', async () => {
    const c = client({ updated: [], latest: { status: null } });
    await expect(
      updateUnreleasedAssessment(c.prisma, 'a1', 't1', {}, undefined, null),
    ).rejects.toThrow(BadRequestException);
  });

  it('falls through to the released/verified refusal when the row is gone or status still matches', async () => {
    const gone = client({ updated: [], latest: null });
    await expect(
      updateUnreleasedAssessment(
        gone.prisma,
        'a1',
        't1',
        {},
        undefined,
        'draft',
      ),
    ).rejects.toThrow(BadRequestException);
    const same = client({ updated: [], latest: { status: 'draft' } });
    await expect(
      updateUnreleasedAssessment(
        same.prisma,
        'a1',
        't1',
        {},
        undefined,
        'draft',
      ),
    ).rejects.toThrow('released or verified');
  });
});
