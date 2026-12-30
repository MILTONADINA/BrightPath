import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  appointmentInterval,
  requireCoveringAssignment,
  requireCurrentPublishedUnit,
  requireOfficePolicy,
  resolveSeatChain,
} from './university-appointment-rules.helper';

const scope = { tenantId: 't1', organizationId: 'org1' } as never;
const d = (s: string) => new Date(s);

describe('appointmentInterval', () => {
  it('parses an open and a bounded interval for a matching office and unit kind', () => {
    expect(
      appointmentInterval({
        office_code: 'DEAN',
        unit_kind: 'faculty',
        effective_from: '2026-01-01T00:00:00Z',
      } as never),
    ).toEqual({
      from: d('2026-01-01T00:00:00Z'),
      to: null,
    });
    expect(
      appointmentInterval({
        office_code: 'DEPARTMENT_CHAIR',
        unit_kind: 'department',
        effective_from: '2026-01-01T00:00:00Z',
        effective_to: '2026-06-01T00:00:00Z',
      } as never).to,
    ).toEqual(d('2026-06-01T00:00:00Z'));
  });
  it('refuses an office on the wrong unit kind and an interval that does not move forward', () => {
    expect(() =>
      appointmentInterval({
        office_code: 'DEAN',
        unit_kind: 'department',
        effective_from: '2026-01-01T00:00:00Z',
      } as never),
    ).toThrow('This office belongs to another unit kind');
    expect(() =>
      appointmentInterval({
        office_code: 'UNKNOWN',
        unit_kind: 'faculty',
        effective_from: '2026-01-01T00:00:00Z',
      } as never),
    ).toThrow(BadRequestException);
    for (const to of ['2026-01-01T00:00:00Z', '2025-12-31T00:00:00Z']) {
      expect(() =>
        appointmentInterval({
          office_code: 'DEAN',
          unit_kind: 'faculty',
          effective_from: '2026-01-01T00:00:00Z',
          effective_to: to,
        } as never),
      ).toThrow('effective_to must be after effective_from');
    }
  });
});

describe('requireCurrentPublishedUnit', () => {
  const tx = (
    unit: unknown,
    head: unknown,
    kind: 'faculty_versions' | 'department_versions',
  ) => {
    const other =
      kind === 'faculty_versions' ? 'department_versions' : 'faculty_versions';
    return {
      [kind]: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(unit)
          .mockResolvedValueOnce(head),
      },
      [other]: { findFirst: jest.fn() },
    } as never;
  };

  it('returns the stable id when the version is the published head, scoped to tenant and leaf', async () => {
    const t = tx(
      { stable_id: 'st1', publication_state: 'published' },
      { id: 'v1' },
      'faculty_versions',
    );
    await expect(
      requireCurrentPublishedUnit(t, scope, 'faculty', 'v1'),
    ).resolves.toEqual({ stableId: 'st1' });
    expect(
      (t as any).faculty_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'v1', tenant_id: 't1', organization_id: 'org1' });
    expect((t as any).department_versions.findFirst).not.toHaveBeenCalled();
  });

  it('reads department versions for a department unit', async () => {
    const t = tx(
      { stable_id: 'st2', publication_state: 'published' },
      { id: 'v2' },
      'department_versions',
    );
    await expect(
      requireCurrentPublishedUnit(t, scope, 'department', 'v2'),
    ).resolves.toEqual({ stableId: 'st2' });
  });

  it('is not found when the version is not in the leaf', async () => {
    const t = tx(null, null, 'faculty_versions');
    await expect(
      requireCurrentPublishedUnit(t, scope, 'faculty', 'v1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses an unpublished version or one that is not the newest published version', async () => {
    await expect(
      requireCurrentPublishedUnit(
        tx(
          { stable_id: 's', publication_state: 'draft' },
          { id: 'v1' },
          'faculty_versions',
        ),
        scope,
        'faculty',
        'v1',
      ),
    ).rejects.toThrow('not the current published version');
    await expect(
      requireCurrentPublishedUnit(
        tx(
          { stable_id: 's', publication_state: 'published' },
          { id: 'newer' },
          'faculty_versions',
        ),
        scope,
        'faculty',
        'v1',
      ),
    ).rejects.toThrow('not the current published version');
    await expect(
      requireCurrentPublishedUnit(
        tx(
          { stable_id: 's', publication_state: 'published' },
          null,
          'faculty_versions',
        ),
        scope,
        'faculty',
        'v1',
      ),
    ).rejects.toThrow('not the current published version');
  });
});

describe('requireCoveringAssignment', () => {
  const run = async (
    staff: unknown,
    assignment: unknown,
    interval: { from: Date; to: Date | null },
  ) => {
    const tx = { staff: { findFirst: jest.fn().mockResolvedValue(staff) } };
    const reader = {
      currentAssignment: jest.fn().mockResolvedValue(assignment),
    };
    const result = await requireCoveringAssignment(
      tx as never,
      reader as never,
      scope,
      'staff1',
      interval,
    ).catch((e) => e);
    return { tx, reader, result };
  };

  it('requires staff of this leaf that are not deleted', async () => {
    const { tx, reader, result } = await run(null, null, {
      from: d('2026-01-01'),
      to: null,
    });
    expect(result).toBeInstanceOf(NotFoundException);
    expect(tx.staff.findFirst.mock.calls[0][0].where).toEqual({
      id: 'staff1',
      tenant_id: 't1',
      organization_id: 'org1',
      deleted_at: null,
    });
    expect(reader.currentAssignment).not.toHaveBeenCalled();
  });

  it('accepts an open-ended assignment and a bounded one covering the whole interval', async () => {
    const open = { effectiveTo: null };
    expect(
      (await run({ id: 's' }, open, { from: d('2026-01-01'), to: null }))
        .result,
    ).toBe(open);
    const bounded = { effectiveTo: d('2026-12-31') };
    const { reader, result } = await run({ id: 's' }, bounded, {
      from: d('2026-01-01'),
      to: d('2026-12-31'),
    });
    expect(result).toBe(bounded);
    expect(reader.currentAssignment).toHaveBeenCalledWith(
      't1',
      'org1',
      'staff1',
      d('2026-01-01'),
    );
  });

  it('refuses a missing assignment, one that ends too early, or an open interval against a bounded assignment', async () => {
    for (const [a, to] of [
      [null, null],
      [{ effectiveTo: d('2026-03-01') }, d('2026-06-01')],
      [{ effectiveTo: d('2026-03-01') }, null],
    ] as const) {
      const { result } = await run({ id: 's' }, a, {
        from: d('2026-01-01'),
        to,
      });
      expect(result).toMatchObject({
        code: expect.stringContaining('ASSIGNMENT'),
      });
    }
  });
});

describe('requireOfficePolicy', () => {
  const req = {} as never;
  it('returns a qualified, conflict-free verdict', async () => {
    const verdict = { qualified: true, conflictFree: true };
    await expect(
      requireOfficePolicy(
        { evaluate: jest.fn().mockResolvedValue(verdict) } as never,
        req,
      ),
    ).resolves.toBe(verdict);
  });
  it('refuses for a missing verdict, a thrown source (fails closed) and an unqualified holder', async () => {
    for (const evaluate of [
      jest.fn().mockResolvedValue(null),
      jest.fn().mockRejectedValue(new Error('down')),
      jest.fn().mockResolvedValue({ qualified: false, conflictFree: true }),
    ]) {
      await expect(
        requireOfficePolicy({ evaluate } as never, req),
      ).rejects.toMatchObject({
        code: expect.stringContaining('QUALIFICATION'),
      });
    }
  });
  it('refuses a conflict of authority', async () => {
    await expect(
      requireOfficePolicy(
        {
          evaluate: jest
            .fn()
            .mockResolvedValue({ qualified: true, conflictFree: false }),
        } as never,
        req,
      ),
    ).rejects.toMatchObject({ code: expect.stringContaining('CONFLICT') });
  });
});

describe('resolveSeatChain', () => {
  const seat = { unitStableId: 'u1', officeCode: 'DEAN' };
  const interval = { from: d('2026-01-01'), to: null };
  const tx = (open: unknown[]) => ({
    academic_office_appointments: {
      findMany: jest.fn().mockResolvedValue(open),
    },
  });

  it('scopes the open-holder read to tenant, leaf, unit and office', async () => {
    const t = tx([]);
    await resolveSeatChain(t as never, scope, seat, null, interval);
    expect(
      t.academic_office_appointments.findMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        tenant_id: 't1',
        organization_id: 'org1',
        unit_stable_id: 'u1',
        office_code: 'DEAN',
        ended_at: null,
      },
      take: 20,
    });
  });

  it('starts a new chain at version 1 for a vacant seat', async () => {
    await expect(
      resolveSeatChain(tx([]) as never, scope, seat, null, interval),
    ).resolves.toEqual({ stableId: null, versionNo: 1, supersedesId: null });
  });

  it('refuses a second current holder without a replacement target', async () => {
    const open = [
      { id: 'a1', stable_id: 's1', version_no: 1, supersedes_id: null },
    ];
    await expect(
      resolveSeatChain(tx(open) as never, scope, seat, null, interval),
    ).rejects.toMatchObject({ code: expect.stringContaining('CONFLICT') });
  });

  it('chains a replacement from the current version only (superseded rows are not current)', async () => {
    const open = [
      { id: 'a2', stable_id: 's1', version_no: 2, supersedes_id: 'a1' },
      { id: 'a1', stable_id: 's1', version_no: 1, supersedes_id: null },
    ];
    await expect(
      resolveSeatChain(tx(open) as never, scope, seat, 'a2', interval),
    ).resolves.toEqual({ stableId: 's1', versionNo: 3, supersedesId: 'a2' });
    await expect(
      resolveSeatChain(tx(open) as never, scope, seat, 'a1', interval),
    ).rejects.toBeDefined();
    await expect(
      resolveSeatChain(tx([]) as never, scope, seat, 'gone', interval),
    ).rejects.toBeDefined();
  });
});
