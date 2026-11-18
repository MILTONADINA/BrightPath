import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  DenyAllTertiaryCapabilityGrants,
  NoAcademicOfficePolicy,
  NoAcademicStructureRules,
  NoRegistrationPreparationAuthority,
  requireTertiaryCapability,
} from './university-tertiary-ports';
import { PrismaStaffLeafAssignmentReader } from './university-staff-assignment.reader';

/** Every default port answers "nothing configured", so every caller denies. */
describe('tertiary default ports deny by default', () => {
  it('grants nothing, configures no rule, policy or checklist', async () => {
    await expect(
      new DenyAllTertiaryCapabilityGrants().isGranted(),
    ).resolves.toBe(false);
    await expect(
      new NoAcademicStructureRules().currentRule(),
    ).resolves.toBeNull();
    await expect(new NoAcademicOfficePolicy().evaluate()).resolves.toBeNull();
    const prep = new NoRegistrationPreparationAuthority();
    await expect(prep.checklist()).resolves.toBeNull();
    await expect(prep.preparerKind()).resolves.toBeNull();
    await expect(prep.verify()).resolves.toMatchObject({
      state: 'unverified',
      sourceRef: null,
    });
  });

  it('requireTertiaryCapability refuses a denied or failing grant source', async () => {
    const request = {
      tenantId: 't',
      organizationId: 'o',
      actorId: 'a',
      capability: 'tertiary.structure.department_version.read',
    } as never;
    await expect(
      requireTertiaryCapability(new DenyAllTertiaryCapabilityGrants(), request),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      requireTertiaryCapability(
        { isGranted: jest.fn().mockRejectedValue(new Error('down')) },
        request,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      requireTertiaryCapability(
        { isGranted: jest.fn().mockResolvedValue(true) },
        request,
      ),
    ).resolves.toBeUndefined();
  });
});

describe('PrismaStaffLeafAssignmentReader', () => {
  const at = new Date('2026-11-01T00:00:00Z');
  const build = (queryRaw: jest.Mock) =>
    new PrismaStaffLeafAssignmentReader({
      $queryRaw: queryRaw,
    } as unknown as PrismaService);

  it('maps the current assignment row', async () => {
    const from = new Date('2026-01-01T00:00:00Z');
    const reader = build(
      jest
        .fn()
        .mockResolvedValue([
          { id: 'a-1', effective_from: from, effective_to: null },
        ]),
    );
    await expect(reader.currentAssignment('t', 'o', 's', at)).resolves.toEqual({
      id: 'a-1',
      effectiveFrom: from,
      effectiveTo: null,
    });
  });

  it('binds tenant, leaf, staff and an optional assignment id into the query', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    await build(queryRaw).currentAssignment('t-1', 'o-1', 's-1', at, 'a-9');
    const sql = queryRaw.mock.calls[0][0] as { values: unknown[]; sql: string };
    expect(sql.values).toEqual(
      expect.arrayContaining(['t-1', 'o-1', 's-1', 'a-9', at]),
    );
    expect(sql.sql).toContain('a.id =');
    const plain = jest.fn().mockResolvedValue([]);
    await build(plain).currentAssignment('t-1', 'o-1', 's-1', at);
    expect((plain.mock.calls[0][0] as { sql: string }).sql).not.toContain(
      'a.id =',
    );
  });

  it('answers null when no assignment is current', async () => {
    await expect(
      build(jest.fn().mockResolvedValue([])).currentAssignment(
        't',
        'o',
        's',
        at,
      ),
    ).resolves.toBeNull();
  });

  it('fails closed to null on a read error', async () => {
    await expect(
      build(jest.fn().mockRejectedValue(new Error('42P01'))).currentAssignment(
        't',
        'o',
        's',
        at,
      ),
    ).resolves.toBeNull();
  });
});
