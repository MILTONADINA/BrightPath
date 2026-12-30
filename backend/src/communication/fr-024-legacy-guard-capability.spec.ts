/**
 * features/feature-09 FR-024 (BP-COMMS-CAPABILITY-001): the legacy
 * communication_role_permissions matrix is not the authority on the
 * CommSendPermissionGuard routes. An explicit capability from
 * communication.capabilities.ts, asked of the COMM_CAPABILITY_GRANTS source, decides;
 * a configured matrix row may only narrow a granted send.
 */
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../prisma/prisma.service';
import {
  COMM_SEND_KIND_CAPABILITY,
  COMM_SEND_PERMISSION_KEY,
  CommSendPermissionGuard,
  type CommSendPermissionSpec,
  commGrantOrganizationId,
} from './comm-send-permission.guard';
import {
  COMM_CAPABILITY_GRANTS,
  COMM_CAPABILITY_NOT_GRANTED,
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from './outbox/comm-capability-grants';
import { COMMUNICATION_CAPABILITIES } from '../common/capabilities/communication.capabilities';
import { SmsModule } from './sms/sms.module';
import { HodModule } from '../hod/hod.module';
import { CommunicationModule } from './communication.module';
import { StoredCommCapabilityGrants } from './outbox/comm-stored-grants';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';

function contextFor(
  spec: CommSendPermissionSpec,
  request: Record<string, unknown>,
): { context: ExecutionContext; reflector: Reflector } {
  const reflector = new Reflector();
  jest
    .spyOn(reflector, 'getAllAndOverride')
    .mockImplementation((key) =>
      key === COMM_SEND_PERMISSION_KEY ? spec : undefined,
    );
  const context = {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, reflector };
}

function teacherRequest(): Record<string, unknown> {
  return {
    user: { sub: ACTOR, tenant_id: TENANT },
    authorizedRoles: ['teacher'],
    authorizedRoleRows: [{ role: 'teacher', organization_id: SCHOOL }],
    organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
    body: {},
    params: {},
  };
}

function prismaWithMatrix(rows: Array<Record<string, unknown>>) {
  return {
    communication_role_permissions: {
      findMany: jest.fn().mockResolvedValue(rows),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ claimed: true }]),
  } as unknown as PrismaService & {
    communication_role_permissions: { findMany: jest.Mock };
  };
}

class RecordingGrants implements CommCapabilityGrantSource {
  readonly asked: CommCapabilityRequest[] = [];
  constructor(private readonly answer: boolean) {}
  isGranted(request: CommCapabilityRequest): Promise<boolean> {
    this.asked.push(request);
    return Promise.resolve(this.answer);
  }
}

describe('FR-024 legacy CommSendPermissionGuard routes require an explicit capability', () => {
  it('declares the broadcast capability in the communication capability list', () => {
    expect(COMMUNICATION_CAPABILITIES).toContain(
      'communication.broadcast.send',
    );
    expect(COMMUNICATION_CAPABILITIES).toContain('communication.message.send');
    expect(COMM_SEND_KIND_CAPABILITY).toEqual({
      send: 'communication.message.send',
      broadcast: 'communication.broadcast.send',
    });
  });

  it('refuses an UNCONFIGURED matrix (legacy allow-by-default) when no grant exists', async () => {
    const prisma = prismaWithMatrix([]);
    const { context, reflector } = contextFor(
      { kind: 'broadcast', channel: 'in_app' },
      teacherRequest(),
    );
    const guard = new CommSendPermissionGuard(
      reflector,
      prisma,
      new DenyAllCommCapabilityGrants(),
    );
    await expect(guard.canActivate(context)).rejects.toThrow(
      new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED),
    );
    // The matrix is never consulted before the capability decides.
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('refuses even when the matrix row grants can_send/can_broadcast', async () => {
    const prisma = prismaWithMatrix([
      {
        role: 'teacher',
        channel: 'sms',
        can_send: true,
        can_broadcast: true,
        requires_approval: false,
        daily_limit: null,
      },
    ]);
    const { context, reflector } = contextFor(
      { kind: 'send', channel: 'sms' },
      teacherRequest(),
    );
    const guard = new CommSendPermissionGuard(
      reflector,
      prisma,
      new DenyAllCommCapabilityGrants(),
    );
    await expect(guard.canActivate(context)).rejects.toThrow(
      COMM_CAPABILITY_NOT_GRANTED,
    );
  });

  it('refuses a caller with no tenant instead of waving it through', async () => {
    const prisma = prismaWithMatrix([]);
    const request = teacherRequest();
    request.user = { sub: ACTOR };
    const { context, reflector } = contextFor(
      { kind: 'broadcast', channel: 'in_app' },
      request,
    );
    const grants = new RecordingGrants(true);
    const guard = new CommSendPermissionGuard(reflector, prisma, grants);
    await expect(guard.canActivate(context)).rejects.toThrow(
      COMM_CAPABILITY_NOT_GRANTED,
    );
    expect(grants.asked).toHaveLength(0);
  });

  it('asks the kind-specific capability for the caller tenant and single school', async () => {
    const prisma = prismaWithMatrix([]);
    const { context, reflector } = contextFor(
      { kind: 'broadcast', channel: 'in_app' },
      teacherRequest(),
    );
    const grants = new RecordingGrants(true);
    const guard = new CommSendPermissionGuard(reflector, prisma, grants);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(grants.asked).toEqual([
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: ACTOR,
        capability: 'communication.broadcast.send',
      },
    ]);
  });

  it('lets a configured matrix deny NARROW a granted send', async () => {
    const prisma = prismaWithMatrix([
      {
        role: 'teacher',
        channel: 'in_app',
        can_send: true,
        can_broadcast: false,
        requires_approval: false,
        daily_limit: null,
      },
    ]);
    const { context, reflector } = contextFor(
      { kind: 'broadcast', channel: 'in_app' },
      teacherRequest(),
    );
    const guard = new CommSendPermissionGuard(
      reflector,
      prisma,
      new RecordingGrants(true),
    );
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('lets requires_approval narrow a granted immediate send', async () => {
    const prisma = prismaWithMatrix([
      {
        role: 'teacher',
        channel: 'in_app',
        can_send: true,
        can_broadcast: true,
        requires_approval: true,
        daily_limit: null,
      },
    ]);
    const { context, reflector } = contextFor(
      { kind: 'broadcast', channel: 'in_app' },
      teacherRequest(),
    );
    const guard = new CommSendPermissionGuard(
      reflector,
      prisma,
      new RecordingGrants(true),
    );
    await expect(guard.canActivate(context)).rejects.toThrow(
      'This communication requires approval before it can be dispatched',
    );
  });

  it('a grant-source failure refuses (fail closed)', async () => {
    const prisma = prismaWithMatrix([]);
    const { context, reflector } = contextFor(
      { kind: 'send', channel: 'email' },
      teacherRequest(),
    );
    const failing: CommCapabilityGrantSource = {
      isGranted: () => Promise.reject(new Error('grant store down')),
    };
    const guard = new CommSendPermissionGuard(reflector, prisma, failing);
    await expect(guard.canActivate(context)).rejects.toThrow(
      COMM_CAPABILITY_NOT_GRANTED,
    );
  });

  it('asks tenant-wide (null school) for a tenant-wide or multi-school caller', () => {
    expect(commGrantOrganizationId(undefined)).toBeNull();
    expect(
      commGrantOrganizationId({ tenantWide: true, organizationIds: [SCHOOL] }),
    ).toBeNull();
    expect(
      commGrantOrganizationId({
        tenantWide: false,
        organizationIds: [SCHOOL, TENANT],
      }),
    ).toBeNull();
    expect(
      commGrantOrganizationId({ tenantWide: false, organizationIds: [SCHOOL] }),
    ).toBe(SCHOOL);
  });

  it.each([
    ['SmsModule', SmsModule],
    ['HodModule', HodModule],
    ['CommunicationModule', CommunicationModule],
  ])('%s binds the stored named grants for the guard', (_name, mod) => {
    const providers = (Reflect.getMetadata('providers', mod) ??
      []) as Array<unknown>;
    const binding = providers.find(
      (p) =>
        typeof p === 'object' &&
        p !== null &&
        (p as { provide?: unknown }).provide === COMM_CAPABILITY_GRANTS,
    ) as { useClass?: unknown } | undefined;
    expect(binding?.useClass).toBe(StoredCommCapabilityGrants);
  });
});
