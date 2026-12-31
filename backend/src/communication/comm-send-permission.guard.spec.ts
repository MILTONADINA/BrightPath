import { COMM_CAPABILITY_NOT_GRANTED } from './outbox/comm-capability-grants';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA, MODULE_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationAnnouncementsController } from './communication-announcements.controller';
import { CommunicationBroadcastsController } from './communication-broadcasts.controller';
import { CommunicationExtendedMessagesController } from './communication-extended-messages.controller';
import { CommunicationController } from './communication.controller';
import { CommunicationModule } from './communication.module';
import { CommunicationsController } from './communications.controller';
import { SmsController } from './sms/sms.controller';
import { SmsModule } from './sms/sms.module';
import {
  COMM_SEND_PERMISSION_KEY,
  CommSendPermission,
  CommSendPermissionGuard,
  CommSendPermissionSpec,
  evaluateCommSendPermission,
} from './comm-send-permission.guard';

const matrixRow = (over: Record<string, unknown> = {}) => ({
  role: 'teacher',
  channel: 'sms',
  can_send: true,
  can_broadcast: false,
  requires_approval: false,
  daily_limit: null,
  ...over,
});

describe('evaluateCommSendPermission (pure matrix decision)', () => {
  it('denies broadcast when the caller role has a row with can_broadcast=false', () => {
    const verdict = evaluateCommSendPermission(
      [matrixRow({ can_send: true, can_broadcast: false })],
      ['teacher'],
      'broadcast',
    );
    expect(verdict.allowed).toBe(false);
    expect(verdict.deniedRoles).toEqual(['teacher']);
  });

  it('denies send when the caller role has a row with can_send=false', () => {
    expect(
      evaluateCommSendPermission(
        [matrixRow({ can_send: false })],
        ['teacher'],
        'send',
      ).allowed,
    ).toBe(false);
  });

  it('allows send when the caller role has a granting row', () => {
    expect(
      evaluateCommSendPermission(
        [matrixRow({ can_send: true })],
        ['teacher'],
        'send',
      ).allowed,
    ).toBe(true);
  });

  it('does not let a restrictive secondary role remove an unrestricted granting role', () => {
    const verdict = evaluateCommSendPermission(
      [
        matrixRow({
          role: 'teacher',
          requires_approval: true,
          daily_limit: 1,
        }),
        matrixRow({
          role: 'admin',
          requires_approval: false,
          daily_limit: null,
        }),
      ],
      ['teacher', 'admin'],
      'send',
    );
    expect(verdict).toMatchObject({
      allowed: true,
      requiresApproval: false,
      dailyLimit: null,
    });
  });

  it('uses the most permissive finite cap when every granting role is capped', () => {
    const verdict = evaluateCommSendPermission(
      [
        matrixRow({ role: 'teacher', daily_limit: 5 }),
        matrixRow({ role: 'admin', daily_limit: 20 }),
      ],
      ['teacher', 'admin'],
      'send',
    );
    expect(verdict.dailyLimit).toBe(20);
  });

  it('allows when the tenant has NO matrix rows for the channel (unconfigured tenants keep legacy behaviour)', () => {
    expect(
      evaluateCommSendPermission([], ['teacher'], 'broadcast').allowed,
    ).toBe(true);
  });

  it('allows when ANY caller role is unconfigured on the channel (least-over-block)', () => {
    // teacher restricted, but the caller is also an admin with no row →
    // the unconfigured admin role retains its legacy allowance.
    expect(
      evaluateCommSendPermission(
        [matrixRow({ role: 'teacher', can_broadcast: false })],
        ['teacher', 'admin'],
        'broadcast',
      ).allowed,
    ).toBe(true);
  });

  it('denies when EVERY caller role is configured and none grants', () => {
    expect(
      evaluateCommSendPermission(
        [
          matrixRow({ role: 'teacher', can_broadcast: false }),
          matrixRow({ role: 'admin', can_broadcast: false }),
        ],
        ['teacher', 'admin'],
        'broadcast',
      ).allowed,
    ).toBe(false);
  });

  it('normalizes role aliases on both sides (school_admin row restricts an admin caller)', () => {
    expect(
      evaluateCommSendPermission(
        [matrixRow({ role: 'school_admin', can_send: false })],
        ['admin'],
        'send',
      ).allowed,
    ).toBe(false);
  });

  it('allows when the caller has no roles at all (nothing to key a restriction on)', () => {
    expect(evaluateCommSendPermission([matrixRow()], [], 'send').allowed).toBe(
      true,
    );
  });
});

describe('CommSendPermissionGuard (CanActivate)', () => {
  let guard: CommSendPermissionGuard;
  let reflector: { getAllAndOverride: jest.Mock };
  let prisma: {
    communication_role_permissions: { findMany: jest.Mock };
    communications: { findFirst: jest.Mock };
    communication_recipients: { findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
  };
  let grants: { isGranted: jest.Mock };

  const makeContext = (request: Record<string, unknown>): ExecutionContext =>
    ({
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  const baseRequest = () => ({
    user: { sub: 'u-1', tenant_id: 'tenant-1' },
    userRoles: ['teacher'],
    authorizedRoles: ['teacher'],
    authorizedRoleRows: [{ role: 'teacher', organization_id: 'school-a' }],
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-a'],
    },
    body: {},
  });

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    prisma = {
      communication_role_permissions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      communications: { findFirst: jest.fn() },
      // FR-073: a stored draft with no recipients reaches nobody.
      communication_recipients: { findMany: jest.fn().mockResolvedValue([]) },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([{ count: 1 }]),
    };
    // FR-024: the capability is the authority. These cases exercise the matrix
    // NARROWING that runs only after a granted capability, so the source grants.
    grants = { isGranted: jest.fn().mockResolvedValue(true) };
    guard = new CommSendPermissionGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
      grants,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('THE FINDING: a teacher restricted by the matrix cannot broadcast SMS', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'broadcast',
      channel: 'sms',
    } satisfies CommSendPermissionSpec);
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({
        role: 'teacher',
        channel: ' SmS ',
        can_send: true,
        can_broadcast: false,
      }),
      matrixRow({ role: 'teacher', channel: 'email', can_broadcast: true }),
    ]);

    await expect(
      guard.canActivate(makeContext(baseRequest())),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // The complete tenant matrix is read so legacy whitespace/case spellings
    // participate in the same canonical channel decision as new rows.
    const arg = prisma.communication_role_permissions.findMany.mock.calls[0][0];
    expect(arg).toEqual({
      where: { tenant_id: 'tenant-1' },
      select: {
        role: true,
        channel: true,
        can_send: true,
        can_broadcast: true,
        requires_approval: true,
        daily_limit: true,
      },
    });
  });

  it('applies role aliases and legacy channel spelling in the same guard verdict', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'SMS',
    } satisfies CommSendPermissionSpec);
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({
        role: ' school_admin ',
        channel: ' sms ',
        can_send: false,
      }),
    ]);
    const request = {
      ...baseRequest(),
      userRoles: ['admin'],
      authorizedRoles: ['ADMIN'],
      authorizedRoleRows: [
        { role: ' school_admin ', organization_id: 'school-a' },
      ],
    };

    await expect(
      guard.canActivate(makeContext(request)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('combines every equivalent legacy row before enforcing approval and quota', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    } satisfies CommSendPermissionSpec);
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({
        role: 'admin',
        channel: 'sms',
        requires_approval: true,
        daily_limit: 1,
      }),
      matrixRow({
        role: ' SCHOOL_ADMIN ',
        channel: ' SmS ',
        requires_approval: false,
        daily_limit: null,
      }),
    ]);
    const request = {
      ...baseRequest(),
      authorizedRoles: ['admin'],
      authorizedRoleRows: [
        { role: 'school_admin', organization_id: 'school-a' },
      ],
    };

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it.each([
    [
      'effective roles',
      {
        authorizedRoleRows: [{ role: 'teacher', organization_id: 'school-a' }],
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      },
    ],
    [
      'assigned role rows',
      {
        authorizedRoles: ['teacher'],
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      },
    ],
    [
      'organization scope',
      {
        authorizedRoles: ['teacher'],
        authorizedRoleRows: [{ role: 'teacher', organization_id: 'school-a' }],
      },
    ],
    [
      'role-row organization scope',
      {
        authorizedRoles: ['teacher'],
        authorizedRoleRows: [{ role: 'teacher' }],
        organizationScope: { tenantWide: true, organizationIds: [] },
      },
    ],
  ])('fails closed when RolesGuard omits %s', async (_label, attachments) => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    });
    const request = {
      user: { sub: 'u-1', tenant_id: 'tenant-1' },
      body: {},
      ...attachments,
    };

    await expect(
      guard.canActivate(makeContext(request)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('INV-TRUTH-004: a configured denial cannot hide beyond a matrix cap', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    });
    const matrix = [
      ...Array.from({ length: 200 }, (_, i) =>
        matrixRow({ role: `unrelated-${i}`, can_send: true }),
      ),
      matrixRow({ role: 'teacher', can_send: false }),
    ];
    prisma.communication_role_permissions.findMany.mockImplementation(
      async (args) => (args.take ? matrix.slice(0, args.take) : matrix),
    );

    await expect(
      guard.canActivate(makeContext(baseRequest())),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('ignores an unrelated role that did not authorize the dispatch route', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'broadcast',
      channel: 'sms',
    } satisfies CommSendPermissionSpec);
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ role: 'teacher', can_broadcast: false }),
    ]);
    const request = {
      ...baseRequest(),
      userRoles: ['teacher', 'nurse'],
      authorizedRoles: ['teacher'],
    };

    await expect(
      guard.canActivate(makeContext(request)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('retains multi-role no-row fail-open semantics after channel filtering', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'broadcast',
      channel: 'sms',
    } satisfies CommSendPermissionSpec);
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ role: 'teacher', can_broadcast: false }),
    ]);
    const request = {
      ...baseRequest(),
      userRoles: ['teacher', 'admin'],
      authorizedRoles: ['teacher', 'admin'],
      authorizedRoleRows: [
        { role: 'teacher', organization_id: 'school-a' },
        { role: 'admin', organization_id: 'school-a' },
      ],
    };

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
  });

  it('allows the send when the matrix row grants can_send', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ role: 'teacher', can_send: true }),
    ]);
    await expect(guard.canActivate(makeContext(baseRequest()))).resolves.toBe(
      true,
    );
  });

  it('keeps an implied teacher route role out of class_teacher policy identity', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ role: 'teacher', can_send: false }),
    ]);
    const request = {
      ...baseRequest(),
      userRoles: ['class_teacher'],
      authorizedRoles: ['teacher'],
      authorizedRoleRows: [
        { role: 'class_teacher', organization_id: 'school-a' },
      ],
    };

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('blocks direct dispatch when the granting role requires approval', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ requires_approval: true }),
    ]);

    await expect(guard.canActivate(makeContext(baseRequest()))).rejects.toThrow(
      'requires approval',
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('blocks the next dispatch once the atomic daily slot is exhausted', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ daily_limit: 1 }),
    ]);
    // Conditional INSERT/UPDATE returns no row when count already equals cap.
    prisma.$queryRaw.mockResolvedValue([]);

    await expect(
      guard.canActivate(makeContext(baseRequest())),
    ).rejects.toMatchObject({ status: 429 });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('allows a send within the daily cap and scopes its slot to tenant, sender, and channel', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ daily_limit: 2 }),
    ]);
    prisma.$queryRaw.mockResolvedValue([{ count: 2 }]);

    await expect(guard.canActivate(makeContext(baseRequest()))).resolves.toBe(
      true,
    );
    const sql = prisma.$queryRaw.mock.calls[0][0];
    expect(sql.values[0]).toBe('comm:daily:tenant-1:u-1:sms');
  });

  it('fails closed when a configured daily counter cannot be reserved', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ daily_limit: 2 }),
    ]);
    prisma.$queryRaw.mockRejectedValue(new Error('counter unavailable'));
    const log = jest.spyOn((guard as any).logger, 'error');

    await expect(
      guard.canActivate(makeContext(baseRequest())),
    ).rejects.toMatchObject({ status: 503 });
    expect(JSON.stringify(log.mock.calls)).not.toContain('counter unavailable');
    expect(JSON.stringify(log.mock.calls)).not.toContain('u-1');
  });

  it('allows when the tenant never configured the matrix (no rows) — existing tenants unaffected', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'broadcast',
      channel: 'sms',
    });
    prisma.communication_role_permissions.findMany.mockResolvedValue([]);
    await expect(guard.canActivate(makeContext(baseRequest()))).resolves.toBe(
      true,
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('is a no-op on routes without @CommSendPermission metadata (no DB reads)', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    await expect(guard.canActivate(makeContext(baseRequest()))).resolves.toBe(
      true,
    );
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('FR-024: refuses a send whose authentication omitted the sender id before any matrix read', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'sms',
    });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ role: 'teacher', can_send: false }),
    ]);
    const request = {
      ...baseRequest(),
      user: { tenant_id: 'tenant-1' },
    };

    // A capability is held by an actor; with no actor there is nothing to grant.
    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(
      COMM_CAPABILITY_NOT_GRANTED,
    );
    expect(grants.isGranted).not.toHaveBeenCalled();
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('preserves the target service 404 when a saved communication is absent', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      communicationIdParam: 'id',
    });
    prisma.communications.findFirst.mockResolvedValue(null);
    const request = {
      ...baseRequest(),
      params: { id: 'missing-communication' },
    };

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
    expect(prisma.communications.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'missing-communication',
        tenant_id: 'tenant-1',
        NOT: { status: 'deleted' },
        sender_id: 'u-1',
      },
      select: { type: true },
    });
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-025: a foreign or deleted draft cannot select a channel-specific guard response', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      communicationIdParam: 'id',
    });
    // The scoped lookup returns null for another sender or a deleted draft. The
    // service then owns the same generic 404 used for a nonexistent ID.
    prisma.communications.findFirst.mockResolvedValue(null);
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ role: 'teacher', can_send: false }),
    ]);
    const request = {
      ...baseRequest(),
      params: { id: 'opaque-communication' },
    };

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
    expect(prisma.communications.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'opaque-communication',
        tenant_id: 'tenant-1',
        NOT: { status: 'deleted' },
        sender_id: 'u-1',
      },
      select: { type: true },
    });
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('reads the channel from the DTO when bodyChannelField is declared', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      channel: 'email',
      bodyChannelField: 'channel',
    });
    const request = { ...baseRequest(), body: { channel: ' SMS ' } };
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ role: 'teacher', channel: ' sms ', can_send: false }),
      matrixRow({ role: 'teacher', channel: 'email', can_send: true }),
    ]);

    await expect(
      guard.canActivate(makeContext(request)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const arg = prisma.communication_role_permissions.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({ tenant_id: 'tenant-1' });
  });

  it('falls back to the static channel when the body field is absent, and to email when neither is set', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      bodyChannelField: 'channel',
    });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ channel: ' EMAIL ', can_send: false }),
      matrixRow({ channel: 'sms', can_send: true }),
    ]);
    await expect(
      guard.canActivate(makeContext({ ...baseRequest(), body: {} })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const arg = prisma.communication_role_permissions.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({ tenant_id: 'tenant-1' });
  });

  it('defers all saved-SMS policy and reservation to the locked exact-count claim', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      communicationIdParam: 'id',
    });
    prisma.communications.findFirst.mockResolvedValue({ type: ' SMS ' });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ role: 'teacher', can_send: false }),
    ]);
    const request = {
      ...baseRequest(),
      params: { id: 'communication-1' },
    };

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
    expect(prisma.communications.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'communication-1',
        tenant_id: 'tenant-1',
        NOT: { status: 'deleted' },
        sender_id: 'u-1',
      },
      select: { type: true },
    });
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('preserves saved-email matrix enforcement in the request guard', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      communicationIdParam: 'id',
    });
    prisma.communications.findFirst.mockResolvedValue({ type: 'email' });
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      matrixRow({ role: 'teacher', channel: ' EMAIL ', can_send: false }),
    ]);
    const request = {
      ...baseRequest(),
      params: { id: 'email-communication' },
    };

    await expect(
      guard.canActivate(makeContext(request)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      prisma.communication_role_permissions.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 'tenant-1' });
  });

  it('preserves tenant-wide authority over a saved communication owned by another sender', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'send',
      communicationIdParam: 'id',
    });
    prisma.communications.findFirst.mockResolvedValue({ type: 'email' });
    const request = {
      ...baseRequest(),
      userRoles: ['admin'],
      authorizedRoles: ['admin'],
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      organizationScope: { tenantWide: true, organizationIds: [] },
      params: { id: 'tenant-wide-communication' },
    };

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
    expect(prisma.communications.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'tenant-wide-communication',
        tenant_id: 'tenant-1',
        NOT: { status: 'deleted' },
      },
      select: { type: true },
    });
  });

  it.each([
    [
      'effective roles disagree with assigned rows',
      {
        authorizedRoles: ['teacher'],
        authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
      },
    ],
    [
      'organization scope disagrees with assigned rows',
      {
        authorizedRoles: ['teacher'],
        authorizedRoleRows: [{ role: 'teacher', organization_id: 'school-b' }],
      },
    ],
  ])('fails closed when %s', async (_label, attachments) => {
    reflector.getAllAndOverride.mockReturnValue({
      kind: 'broadcast',
      channel: 'sms',
    });
    const request = { ...baseRequest(), ...attachments };

    await expect(
      guard.canActivate(makeContext(request)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-024: refuses a caller with no tenant context (no grant to hold), before the matrix', async () => {
    reflector.getAllAndOverride.mockReturnValue({ kind: 'send' });
    const request = { user: { sub: 'u-1' }, body: {} };
    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(
      COMM_CAPABILITY_NOT_GRANTED,
    );
    expect(grants.isGranted).not.toHaveBeenCalled();
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('exports a SetMetadata decorator keyed by COMM_SEND_PERMISSION_KEY', () => {
    // Applying the decorator must stamp the spec under the guard's key.
    const spec: CommSendPermissionSpec = { kind: 'broadcast', channel: 'sms' };
    class Dummy {
      @CommSendPermission(spec)
      handler() {}
    }
    const stored = Reflect.getMetadata(
      COMM_SEND_PERMISSION_KEY,
      Dummy.prototype.handler,
    ) as CommSendPermissionSpec;
    expect(stored).toEqual(spec);
  });
});

describe('communication send-route permission wiring', () => {
  const cases: Array<[string, object, string, CommSendPermissionSpec]> = [
    [
      'direct message',
      CommunicationController.prototype,
      'sendMessage',
      { kind: 'send', channel: 'in_app' },
    ],
    [
      'legacy broadcast',
      CommunicationBroadcastsController.prototype,
      'sendBroadcast',
      { kind: 'broadcast', channel: 'in_app' },
    ],
    [
      'announcement',
      CommunicationAnnouncementsController.prototype,
      'createAnnouncement',
      { kind: 'broadcast', channel: 'in_app' },
    ],
    [
      'extended broadcast',
      CommunicationExtendedMessagesController.prototype,
      'broadcast',
      { kind: 'broadcast', channel: 'in_app' },
    ],
    [
      'parent-to-school message',
      CommunicationExtendedMessagesController.prototype,
      'parentToSchool',
      { kind: 'send', channel: 'in_app' },
    ],
    [
      'saved communication',
      CommunicationsController.prototype,
      'send',
      { kind: 'send', communicationIdParam: 'id' },
    ],
    [
      'email relay',
      CommunicationsController.prototype,
      'sendEmail',
      { kind: 'send', channel: 'email' },
    ],
    [
      'single SMS',
      SmsController.prototype,
      'sendSms',
      { kind: 'send', channel: 'sms' },
    ],
    [
      'bulk SMS',
      SmsController.prototype,
      'sendBulkSms',
      { kind: 'broadcast', channel: 'sms' },
    ],
  ];

  it.each(cases)(
    '%s dispatch is guarded by its exact matrix capability',
    (_label, prototype, method, expected) => {
      const handler = prototype[method as keyof typeof prototype];
      expect(Reflect.getMetadata(COMM_SEND_PERMISSION_KEY, handler)).toEqual(
        expected,
      );
      expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
        CommSendPermissionGuard,
      );
    },
  );

  it.each([
    ['communication', CommunicationModule],
    ['sms', SmsModule],
  ])('%s module provides the route guard', (_label, moduleType) => {
    expect(
      Reflect.getMetadata(MODULE_METADATA.PROVIDERS, moduleType),
    ).toContain(CommSendPermissionGuard);
  });
});
