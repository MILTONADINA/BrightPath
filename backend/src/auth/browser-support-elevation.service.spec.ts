import { Test } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from './live-operator.spec-helper';
import {
  BrowserSupportElevationService,
  type BrowserElevationRow,
} from './browser-support-elevation.service';

const target = {
  tenant_id: 'tenant-1',
  organization_id: 'school-a',
  status: 'active',
};
const data = { targetUserId: 'target', reason: 'support', intent_id: 'intent' };

function fixture(roles: string[]) {
  // A missing ceiling must admit the target, not fail on an incomplete double.
  const row = {
    id: 'elevation',
    admin_id: 'actor',
    target_user_id: 'target',
    tenant_id: 'tenant-1',
    reason: 'support',
    started_at: new Date(),
    expires_at: new Date(),
    ended_at: null,
  };
  const prisma = {
    // INV-AUTHZ-350: the actor is a live platform operator.
    ...liveOperatorGrantReads('actor'),
    profiles: {
      findFirst: jest.fn().mockResolvedValue(target),
      ...tenantlessProfileReads(),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
    },
    $queryRaw: jest
      .fn()
      .mockResolvedValueOnce([{ ok: true }])
      .mockResolvedValueOnce([
        { role: 'platform_admin', organization_id: null },
      ])
      .mockResolvedValueOnce(
        roles.map((role) => ({ role, organization_id: null })),
      )
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row]),
    $executeRaw: jest.fn(),
  };
  return {
    prisma,
    row,
    module: Test.createTestingModule({
      providers: [
        BrowserSupportElevationService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: (run: (tx: typeof prisma) => Promise<unknown>) =>
              run(prisma),
          },
        },
      ],
    }).compile(),
  };
}

describe('browser support uses the native impersonation role ceiling', () => {
  it.each([
    ['equal', ['platform_admin']],
    ['higher', ['vendor']],
    ['multiple roles, equal', ['teacher', 'platform_admin']],
    ['multiple roles, higher', ['student', 'vendor']],
  ])(
    'refuses %s authority before any elevation write',
    async (_label, roles) => {
      const f = fixture(roles);
      const module = await f.module;
      await expect(
        module
          .get(BrowserSupportElevationService)
          .start('web-session', 1, 'actor', data),
      ).rejects.toThrow(ForbiddenException);
      expect(f.prisma.$executeRaw).not.toHaveBeenCalled();
      expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(3);
      await module.close();
    },
  );

  it('admits a lower-authority multi-role target after scoped authority checks', async () => {
    const f = fixture(['student', 'teacher']);
    const { row } = f;
    const module = await f.module;
    await expect(
      module
        .get(BrowserSupportElevationService)
        .start('web-session', 1, 'actor', data),
    ).resolves.toMatchObject({ elevated: true, session: { id: row.id } });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(6);
    expect(f.prisma.$executeRaw).toHaveBeenCalledTimes(1);
    await module.close();
  });
});

// A platform_admin ceiling authority and a lower target, as the admitted path.
const platformRole = { role: 'platform_admin', organization_id: null };
const studentRole = { role: 'student', organization_id: null };

function elevationRow(
  overrides: Partial<BrowserElevationRow> = {},
): BrowserElevationRow {
  return {
    id: 'elevation',
    admin_id: 'actor',
    target_user_id: 'target',
    tenant_id: 'tenant-1',
    reason: 'support',
    started_at: new Date(0),
    expires_at: new Date(3_600_000),
    ended_at: null,
    ...overrides,
  };
}

/**
 * The same wiring as fixture(), with one canned $queryRaw answer per read in
 * call order. $queryRaw is also exposed on the provider so the non-transaction
 * status read hits the same double.
 */
function lifecycleFixture(answers: unknown[], reason = 'support') {
  const prisma = {
    // INV-AUTHZ-350: the actor is a live platform operator.
    ...liveOperatorGrantReads('actor'),
    profiles: {
      findFirst: jest.fn().mockResolvedValue(target),
      ...tenantlessProfileReads(),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
    },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };
  for (const answer of answers) prisma.$queryRaw.mockResolvedValueOnce(answer);
  return {
    prisma,
    data: { targetUserId: 'target', reason, intent_id: 'intent' },
    module: Test.createTestingModule({
      providers: [
        BrowserSupportElevationService,
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: prisma.$queryRaw,
            $transaction: (run: (tx: typeof prisma) => Promise<unknown>) =>
              run(prisma),
          },
        },
      ],
    }).compile(),
  };
}

describe('browser support elevation lifecycle refusals and outcomes', () => {
  it.each<[string, Array<{ ok: boolean }>]>([
    ['the lock row absent', []],
    ['the lock not held', [{ ok: false }]],
  ])(
    'start refuses %s with 401 before any authority read or write',
    async (_label, locked) => {
      const f = lifecycleFixture([locked]);
      const module = await f.module;
      const start = module
        .get(BrowserSupportElevationService)
        .start('web-session', 1, 'actor', f.data);
      await expect(start).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(start).rejects.toMatchObject({
        status: 401,
        message: 'Support session unavailable',
      });
      expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(f.prisma.$executeRaw).not.toHaveBeenCalled();
      await module.close();
    },
  );

  it('start refuses a whitespace-only reason with 400 before closing any elevation', async () => {
    const f = lifecycleFixture(
      [[{ ok: true }], [platformRole], [studentRole]],
      '   ',
    );
    const module = await f.module;
    const start = module
      .get(BrowserSupportElevationService)
      .start('web-session', 1, 'actor', f.data);
    await expect(start).rejects.toBeInstanceOf(BadRequestException);
    await expect(start).rejects.toMatchObject({
      status: 400,
      message: 'A support reason is required',
    });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(3);
    expect(f.prisma.$executeRaw).not.toHaveBeenCalled();
    await module.close();
  });

  it.each<[string, Partial<BrowserElevationRow>]>([
    ['a different target', { target_user_id: 'another-target' }],
    ['a different reason', { reason: 'audit' }],
    ['an already-ended elevation', { ended_at: new Date(0) }],
  ])(
    'start refuses an intent reused for %s with 400 after closing the old elevation',
    async (_label, override) => {
      const f = lifecycleFixture([
        [{ ok: true }],
        [platformRole],
        [studentRole],
        [elevationRow(override)],
      ]);
      const module = await f.module;
      const start = module
        .get(BrowserSupportElevationService)
        .start('web-session', 1, 'actor', f.data);
      await expect(start).rejects.toBeInstanceOf(BadRequestException);
      await expect(start).rejects.toMatchObject({
        status: 400,
        message: 'Support intent has already been used',
      });
      expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(4);
      expect(f.prisma.$executeRaw).toHaveBeenCalledTimes(1);
      await module.close();
    },
  );

  it('start replays an identical unused intent without a new elevation or alert', async () => {
    const previous = elevationRow();
    const f = lifecycleFixture([
      [{ ok: true }],
      [platformRole],
      [studentRole],
      [previous],
    ]);
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const module = await f.module;
    await expect(
      module
        .get(BrowserSupportElevationService)
        .start('web-session', 1, 'actor', f.data),
    ).resolves.toEqual({
      elevated: true,
      reason: previous.reason,
      session: {
        id: previous.id,
        admin_id: previous.admin_id,
        target_user_id: previous.target_user_id,
        target_tenant_id: previous.tenant_id,
        started_at: previous.started_at,
        expires_at: previous.expires_at,
      },
    });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(4);
    expect(f.prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
    await module.close();
  });

  it('start refuses while another live elevation exists with 400', async () => {
    const f = lifecycleFixture([
      [{ ok: true }],
      [platformRole],
      [studentRole],
      [],
      [elevationRow()],
    ]);
    const module = await f.module;
    const start = module
      .get(BrowserSupportElevationService)
      .start('web-session', 1, 'actor', f.data);
    await expect(start).rejects.toBeInstanceOf(BadRequestException);
    await expect(start).rejects.toMatchObject({
      status: 400,
      message: 'End current support elevation first',
    });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(5);
    expect(f.prisma.$executeRaw).toHaveBeenCalledTimes(1);
    await module.close();
  });

  it('start refuses an insert that returns no row with 401', async () => {
    const f = lifecycleFixture([
      [{ ok: true }],
      [platformRole],
      [studentRole],
      [],
      [],
      [],
    ]);
    const module = await f.module;
    const start = module
      .get(BrowserSupportElevationService)
      .start('web-session', 1, 'actor', f.data);
    await expect(start).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(start).rejects.toMatchObject({
      status: 401,
      message: 'Support session unavailable',
    });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(6);
    expect(f.prisma.$executeRaw).toHaveBeenCalledTimes(1);
    await module.close();
  });

  it('status displays the elevation row of this session only', async () => {
    const row = elevationRow();
    const f = lifecycleFixture([[row]]);
    const module = await f.module;
    await expect(
      module.get(BrowserSupportElevationService).status('web-session', 'actor'),
    ).resolves.toEqual({
      elevated: true,
      reason: row.reason,
      session: {
        id: row.id,
        admin_id: row.admin_id,
        target_user_id: row.target_user_id,
        target_tenant_id: row.tenant_id,
        started_at: row.started_at,
        expires_at: row.expires_at,
      },
    });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(f.prisma.$queryRaw.mock.calls[0]).toContain('web-session');
    expect(f.prisma.$queryRaw.mock.calls[0]).toContain('actor');
    await module.close();
  });

  it('status answers the empty display when the session holds no elevation', async () => {
    const f = lifecycleFixture([[]]);
    const module = await f.module;
    await expect(
      module.get(BrowserSupportElevationService).status('web-session', 'actor'),
    ).resolves.toEqual({ elevated: false, reason: null, session: null });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(1);
    await module.close();
  });

  it('stop closes this session elevation once with the close flag and answers success', async () => {
    const row = elevationRow();
    const f = lifecycleFixture([[{ ok: true }], [row]]);
    const module = await f.module;
    await expect(
      module
        .get(BrowserSupportElevationService)
        .stop('web-session', 2, 'actor', row.id),
    ).resolves.toEqual({ success: true });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(2);
    expect(f.prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(f.prisma.$executeRaw.mock.calls[0]).toContain('web-session');
    expect(f.prisma.$executeRaw.mock.calls[0]).toContain('actor');
    // The close flag is a SQL literal, distinct from the skip path's absent call.
    const closeSql = (f.prisma.$executeRaw.mock.calls[0][0] as string[]).join(
      '?',
    );
    expect(closeSql).toContain('bff_close_support_elevations');
    expect(closeSql).toContain(',true)');
    await module.close();
  });

  it.each<[string, Array<{ ok: boolean }>]>([
    ['the lock row absent', []],
    ['the lock not held', [{ ok: false }]],
  ])(
    'stop refuses %s with 401 before reading the elevation',
    async (_label, locked) => {
      const f = lifecycleFixture([locked]);
      const module = await f.module;
      const stop = module
        .get(BrowserSupportElevationService)
        .stop('web-session', 2, 'actor', 'elevation');
      await expect(stop).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(stop).rejects.toMatchObject({
        status: 401,
        message: 'Support session unavailable',
      });
      expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(f.prisma.$executeRaw).not.toHaveBeenCalled();
      await module.close();
    },
  );

  it('stop refuses an elevation outside this session with 403', async () => {
    const f = lifecycleFixture([[{ ok: true }], []]);
    const module = await f.module;
    const stop = module
      .get(BrowserSupportElevationService)
      .stop('web-session', 2, 'actor', 'elevation');
    await expect(stop).rejects.toBeInstanceOf(ForbiddenException);
    await expect(stop).rejects.toMatchObject({
      status: 403,
      message: 'Support session unavailable',
    });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(2);
    expect(f.prisma.$executeRaw).not.toHaveBeenCalled();
    await module.close();
  });

  it('stop of an already-ended elevation answers success without closing again', async () => {
    const f = lifecycleFixture([
      [{ ok: true }],
      [elevationRow({ ended_at: new Date(0) })],
    ]);
    const module = await f.module;
    await expect(
      module
        .get(BrowserSupportElevationService)
        .stop('web-session', 2, 'actor', 'elevation'),
    ).resolves.toEqual({ success: true });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(2);
    expect(f.prisma.$executeRaw).not.toHaveBeenCalled();
    await module.close();
  });
});
