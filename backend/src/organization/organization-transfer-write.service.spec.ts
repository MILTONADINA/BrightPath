import { overrideInstitutionAuthorityForTest as f62OverrideAuthority } from './organization-authority.spec-fixture';
import {
  INSTITUTION_AUTHORITY_OPERATIONS as F62OPS,
  assertCurrentAssignment as f62AssertCurrentAssignment,
  assertLeafAuthority as f62AssertLeafAuthority,
} from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationStaffAssignmentsService as F62StaffAssignmentsService } from './organization-staff-assignments.service';
import * as F62A from './organization-authority.spec-fixture';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { OrganizationTransferWriteService } from './organization-transfer-write.service';
import { activateDuePrincipalTransfers } from './principal-transfer-transition.helper';

/**
 * Feature 42 FR-016: a principal role removal ends the source principal's
 * tenant assurance (session elevations + sessions) inside the same
 * transaction, so every tx that swaps a role must carry those models.
 */
function assuranceTx() {
  return {
    session_elevations: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $executeRaw: jest.fn().mockResolvedValue(0),
  };
}

/**
 * FR-003 authority-generation bump and the BFF-storage probe run raw SQL in
 * the same transaction; every other raw read is answered by `inner`.
 */
function assuranceRaw(inner: jest.Mock): jest.Mock {
  return jest.fn(
    (query: { strings?: readonly string[] }, ...rest: unknown[]) => {
      const text = (query?.strings ?? []).join('?');
      if (text.includes('authority_generations'))
        return Promise.resolve([{ generation: 1n }]);
      if (text.includes('to_regclass') || text.includes('to_regprocedure')) {
        return Promise.resolve([{ installed: false }]);
      }
      return inner(query, ...rest);
    },
  );
}

describe('OrganizationTransferWriteService', () => {
  let service: OrganizationTransferWriteService;
  const principalAssignment = {
    id: 'principal-role-not-deputy',
    role: 'principal',
    organization_id: 'org-1',
  };
  const prisma = {
    principal_transfer_requests: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    user_roles: { findFirst: jest.fn(), findMany: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findMany.mockImplementation((args: any) =>
      Promise.resolve(
        args.where.role
          ? [principalAssignment]
          : [{ role: 'admin', organization_id: null }],
      ),
    );
    service = new OrganizationTransferWriteService(prisma as any);
  });

  it('rejects when tenant context missing', async () => {
    await expect(
      service.cancelTransferRequest('r1', '', 'reviewer'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('404s when the request is not in the caller tenant', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue(null);
    await expect(
      service.cancelTransferRequest('r1', 't1', 'reviewer'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.principal_transfer_requests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'r1', tenant_id: 't1' } }),
    );
    const query = prisma.principal_transfer_requests.findFirst.mock.calls[0][0];
    expect(query.select).toBeDefined();
    expect(query.select.school_id).toBeUndefined();
  });

  it('cancels a pending request (compare-and-set)', async () => {
    prisma.principal_transfer_requests.findFirst
      .mockResolvedValueOnce({
        id: 'r1',
        status: 'pending',
        from_principal_id: 'source',
      }) // loadOwnRequest
      .mockResolvedValueOnce({
        id: 'r1',
        status: 'cancelled',
        from_principal_id: 'source',
      }); // re-read
    prisma.principal_transfer_requests.updateMany.mockResolvedValue({
      count: 1,
    });
    const res = await service.cancelTransferRequest('r1', 't1', 'reviewer');
    expect(res.status).toBe('cancelled');
    expect(prisma.principal_transfer_requests.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'r1',
        tenant_id: 't1',
        from_principal_id: 'source',
        status: 'pending',
      },
      data: expect.objectContaining({ status: 'cancelled' }),
    });
  });

  it('throws 409 when the request was decided concurrently mid-cancel', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'source',
    });
    prisma.principal_transfer_requests.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(
      service.cancelTransferRequest('r1', 't1', 'reviewer'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects cancelling a non-pending request', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'approved',
    });
    await expect(
      service.cancelTransferRequest('r1', 't1', 'reviewer'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects school-A leadership reviewing a school-B principal transfer', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r-school-b',
      status: 'pending',
      from_principal_id: 'principal-b',
      to_principal_id: 'incoming-b',
    });
    prisma.user_roles.findMany
      .mockResolvedValueOnce([
        {
          id: 'principal-b-row',
          role: 'principal',
          organization_id: 'school-b',
        },
      ])
      .mockResolvedValueOnce([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-b' },
      ]);

    await expect(
      service.decideTransferRequest(
        'r-school-b',
        'tenant-1',
        'reviewer-a',
        false,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('quarantines a transfer whose source has multiple principal organizations', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r-ambiguous',
      status: 'pending',
      from_principal_id: 'ambiguous-principal',
      to_principal_id: 'incoming',
    });
    prisma.user_roles.findMany.mockResolvedValueOnce([
      { id: 'pa', role: 'principal', organization_id: 'school-a' },
      { id: 'pb', role: 'principal', organization_id: 'school-b' },
    ]);

    await expect(
      service.decideTransferRequest(
        'r-ambiguous',
        'tenant-1',
        'tenant-owner',
        true,
      ),
    ).rejects.toThrow('assignment is ambiguous');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a transfer (no role swap) via the compare-and-set claim', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'f',
      to_principal_id: 't',
    });
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));
    const res = await service.decideTransferRequest('r1', 't1', 'rev', false);
    expect(res).toEqual({ success: true, status: 'rejected' });
    // The status guard is keyed on the source state INSIDE the tx.
    expect(tx.principal_transfer_requests.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'r1',
        tenant_id: 't1',
        from_principal_id: 'f',
        status: 'pending',
      },
      data: expect.objectContaining({ status: 'rejected' }),
    });
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('approves a transfer and swaps the principal role (winning claim)', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'new-principal-role' }),
      },
      $queryRaw: assuranceRaw(
        jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
      ),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));
    const res = await service.decideTransferRequest('r1', 't1', 'rev', true);
    expect(res).toEqual({ success: true, status: 'approved' });
    expect(tx.principal_transfer_requests.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          id: 'r1',
          tenant_id: 't1',
          from_principal_id: 'from',
          status: 'pending',
        },
        data: expect.objectContaining({ status: 'activating' }),
      }),
    );
    expect(tx.user_roles.deleteMany).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'principal-role-not-deputy',
        user_id: 'from',
        tenant_id: 't1',
        role: 'principal',
        organization_id: 'org-1',
      },
    });
    expect(tx.user_roles.create).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.create).toHaveBeenCalledWith({
      data: {
        user_id: 'to',
        role: 'principal',
        tenant_id: 't1',
        organization_id: 'org-1',
      },
    });
  });

  it('rejects a deputy-principal-only source before claiming the request', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'deputy-request',
      status: 'pending',
      from_principal_id: 'deputy-only',
      to_principal_id: 'to',
    });
    prisma.user_roles.findMany.mockResolvedValueOnce([]);
    const illicitTx = {
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'illicit-principal-grant' }),
      },
      $queryRaw: assuranceRaw(
        jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
      ),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(illicitTx));

    await expect(
      service.decideTransferRequest('deputy-request', 't1', 'reviewer', true),
    ).rejects.toThrow('Source user is not currently a principal');

    expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(0);
  });

  it('preserves a TVET principal role and organization scope', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'tvet-request',
      status: 'pending',
      from_principal_id: 'tvet-from',
      to_principal_id: 'tvet-to',
    });
    prisma.user_roles.findMany
      .mockResolvedValueOnce([
        {
          id: 'tvet-role-row',
          role: 'tvet_principal',
          organization_id: 'tvet-org',
        },
      ])
      .mockResolvedValueOnce([{ role: 'admin', organization_id: null }]);
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'new-tvet-role' }),
      },
      $queryRaw: assuranceRaw(
        jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
      ),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    const out = await service.decideTransferRequest(
      'tvet-request',
      't1',
      'reviewer',
      true,
    );

    expect(out).toEqual({ success: true, status: 'approved' });
    expect(tx.user_roles.deleteMany).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.deleteMany.mock.calls[0][0].where).toEqual({
      id: 'tvet-role-row',
      user_id: 'tvet-from',
      tenant_id: 't1',
      role: 'tvet_principal',
      organization_id: 'tvet-org',
    });
    expect(tx.user_roles.create).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.create.mock.calls[0][0].data).toEqual({
      user_id: 'tvet-to',
      tenant_id: 't1',
      role: 'tvet_principal',
      organization_id: 'tvet-org',
    });
  });

  it('rejects approval when the target is not active staff in the caller tenant', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'foreign-target',
    });
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: assuranceRaw(
        jest
          .fn()
          .mockResolvedValueOnce([{ is_future: false }])
          .mockResolvedValueOnce([{ id: 'school-claimed' }])
          .mockResolvedValueOnce([]),
      ),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('409s when a concurrent decision claimed it first (count===0, no role swap)', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        // Lost the race: another approve/reject flipped pending between read
        // and this claim.
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: assuranceRaw(
        jest.fn().mockResolvedValue([{ is_future: false }]),
      ),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));
    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('translates a unique-constraint collision (P2002) to 409', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects approval when source is not a principal', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    prisma.user_roles.findMany.mockResolvedValueOnce([]);
    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects deciding a request that has already been decided', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'approved',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('schedules a future-dated approval without changing the school or roles', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'future-transfer',
      tenant_id: 't1',
      status: 'pending',
      from_principal_id: 'from-future',
      to_principal_id: 'to-future',
      effective_date: new Date('2026-09-01'),
      reason: 'future handover',
    });
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: assuranceRaw(
        jest.fn().mockResolvedValue([{ is_future: true }]),
      ),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(
      service.decideTransferRequest(
        'future-transfer',
        't1',
        'reviewer-future',
        true,
      ),
    ).resolves.toEqual({ success: true, status: 'scheduled' });
    expect(tx.principal_transfer_requests.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'future-transfer',
        tenant_id: 't1',
        from_principal_id: 'from-future',
        status: 'pending',
      },
      data: expect.objectContaining({ status: 'scheduled' }),
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    // The future/past decision stays in the DATABASE (never a JS `new Date()`),
    // but INV-TIME-001 resolves that day in the TENANT's zone — a bare
    // `CURRENT_DATE` is the Postgres session day (UTC on Supabase), which moved
    // the handover a calendar day for every non-UTC tenant.
    const clockSql: string = tx.$queryRaw.mock.calls[0][0].strings.join('');
    expect(clockSql).toContain('CURRENT_TIMESTAMP AT TIME ZONE');
    expect(clockSql).not.toContain('CURRENT_DATE');
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('fails closed when the exact school no longer names the source principal', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'stale-school-transfer',
      tenant_id: 't1',
      status: 'pending',
      from_principal_id: 'from-stale',
      to_principal_id: 'to-stale',
      effective_date: new Date('2026-08-01'),
      reason: 'stale handover',
    });
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: assuranceRaw(
        jest
          .fn()
          .mockResolvedValueOnce([{ is_future: false }])
          .mockResolvedValueOnce([]),
      ),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(
      service.decideTransferRequest(
        'stale-school-transfer',
        't1',
        'reviewer-stale',
        true,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('activates a due scheduled transfer and completes both school and role transitions', async () => {
    const due = {
      id: 'due-transfer',
      tenant_id: 't1',
      from_principal_id: 'from-due',
      to_principal_id: 'to-due',
      effective_date: new Date('2026-08-17'),
      reason: 'due handover',
    };
    prisma.$queryRaw.mockResolvedValue([due]);
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        findFirst: jest.fn().mockResolvedValue(principalAssignment),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'due-new-role' }),
      },
      $queryRaw: assuranceRaw(
        jest
          .fn()
          .mockResolvedValueOnce([{ id: 'school-due' }])
          .mockResolvedValueOnce([{ id: 'target-due' }]),
      ),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(activateDuePrincipalTransfers(prisma as any)).resolves.toBe(1);
    expect(tx.principal_transfer_requests.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({ status: 'scheduled' }),
        data: expect.objectContaining({ status: 'activating' }),
      }),
    );
    expect(tx.principal_transfer_requests.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ status: 'activating' }),
        data: expect.objectContaining({ status: 'approved' }),
      }),
    );
    expect(tx.user_roles.deleteMany).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.create).toHaveBeenCalledTimes(1);
  });
});

// ── Feature 62 D3 anchor (features/feature-62-institution-model.md) ──────────
// A principal transfer moves a role row; it is not a staff-to-leaf
// assignment. The feature-62 assignment service records each assignment as
// one effective-dated transition, and only the still-current one permits its
// exact operation: a role row (for example a transferred principal's) or a
// group directory entry permits nothing, and no assignment reaches a third
// leaf. Written, not run.
it('BP-BLUEPRINT-0501-ASSIGNMENT-001 BP-BLUEPRINT-0501-ASSIGNMENT-AC-001: Only the still-current staff assignment permits its operation', async () => {
  const LEAF_ADMIN = '8e000000-0000-4000-8000-000000000001';
  const STAFF = '8e000000-0000-4000-8000-000000000002';
  const admin = {
    tenantId: F62A.TENANT,
    userId: LEAF_ADMIN,
    secondFactorVerified: true,
  };
  const staff = {
    tenantId: F62A.TENANT,
    userId: STAFF,
    secondFactorVerified: true,
  };
  const restore = f62OverrideAuthority({
    [F62OPS.STAFF_ASSIGNMENT_CREATE]: ['principal'],
    [F62OPS.STAFF_ASSIGNMENT_REVOKE]: ['principal'],
    [F62OPS.COMMUNICATION_COMPOSE]: ['teacher', 'principal'],
  });
  try {
    const prisma = F62A.createAuthorityPrisma();
    F62A.grantRole(prisma, LEAF_ADMIN, F62A.LEAF_A, 'principal');
    F62A.grantRole(prisma, LEAF_ADMIN, F62A.LEAF_B, 'principal');
    prisma.staff.rows.push({
      id: 'directory-entry',
      tenant_id: F62A.TENANT,
      organization_id: F62A.GROUP_ROOT,
      user_id: STAFF,
    });
    const service = new F62StaffAssignmentsService(prisma);
    const create = (organization_id: string, intent_id: string) => ({
      organization_id,
      intent_id,
      staff_user_id: STAFF,
      operation_id: F62OPS.COMMUNICATION_COMPOSE,
      effective_from: '2026-01-01T00:00:00Z',
    });

    const a = await service.create(
      admin,
      create(F62A.LEAF_A, '8e000000-0000-4000-8000-0000000000a1') as never,
    );
    await service.create(
      admin,
      create(F62A.LEAF_B, '8e000000-0000-4000-8000-0000000000b1') as never,
    );
    await service.revoke(admin, a.id, {
      organization_id: F62A.LEAF_A,
      intent_id: '8e000000-0000-4000-8000-0000000000a2',
      reason: 'moved to school B',
    });
    const actions = prisma.audit_logs.rows.map(
      (r: { action: string }) => r.action,
    );
    expect(actions.length).toBe(3);

    const at = new Date('2026-06-01T00:00:00Z');
    const verdict = async (leaf: string, op: string) =>
      (
        await F62A.statusOf(
          f62AssertCurrentAssignment(prisma, staff, leaf, op as never, at),
        )
      ).status;
    expect(await verdict(F62A.LEAF_A, F62OPS.COMMUNICATION_COMPOSE)).toBe(403);
    expect(await verdict(F62A.LEAF_B, F62OPS.COMMUNICATION_COMPOSE)).toBe(200);
    expect(await verdict(F62A.LEAF_B, F62OPS.COMMUNICATION_DISPATCH)).toBe(403);
    expect(await verdict(F62A.LEAF_C, F62OPS.COMMUNICATION_COMPOSE)).toBe(403);

    // A role row alone (what a principal transfer moves) permits nothing.
    F62A.grantRole(prisma, STAFF, F62A.LEAF_C, 'principal');
    await expect(
      F62A.statusOf(
        f62AssertLeafAuthority(
          prisma,
          staff,
          F62A.LEAF_C,
          F62OPS.COMMUNICATION_COMPOSE,
          at,
        ),
      ),
    ).resolves.toEqual({
      status: 403,
      code: 'INSTITUTION_AUTHORITY.ASSIGNMENT.NOT_CURRENT',
    });
    // The group directory entry grants nothing either.
    await expect(
      F62A.statusOf(
        f62AssertLeafAuthority(
          prisma,
          staff,
          F62A.GROUP_ROOT,
          F62OPS.COMMUNICATION_COMPOSE,
          at,
        ),
      ),
    ).resolves.toMatchObject({ status: 404 });

    const reads = prisma.staff_leaf_assignments.findFirst.mock.calls.map(
      (call: Array<{ where: Record<string, unknown> }>) => call[0].where,
    );
    expect(reads.length).toBeGreaterThan(0);
    for (const where of reads) {
      expect(where.tenant_id).toBe(F62A.TENANT);
      expect(where.organization_id).toEqual(expect.any(String));
    }
  } finally {
    restore();
  }
});
