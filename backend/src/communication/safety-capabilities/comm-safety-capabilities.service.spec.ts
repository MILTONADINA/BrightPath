import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DomainException } from '../../common/errors/domain.exception';
import { PrismaService } from '../../prisma/prisma.service';
import { COMM_EMERGENCY_ADMISSION } from '../emergency/comm-emergency-admission';
import { COMM_CAPABILITY_GRANTS } from '../outbox/comm-capability-grants';
import { CommSafetyCapabilitiesService } from './comm-safety-capabilities.service';
import {
  ACTOR,
  FOREIGN_SCHOOL,
  FakeAdmission,
  FakeGrants,
  OTHER_ACTOR,
  OTHER_TENANT,
  SCHOOL,
  SECOND_SCHOOL,
  TENANT,
  UNKNOWN_SCHOOL,
  schoolTable,
} from './comm-safety-capabilities.spec-helper';

/** Written out here on purpose: the expectation must not come from the code. */
const TENANT_WIDE = [
  'communication.block',
  'communication.report',
  'communication.preference.set',
  'communication.moderation.view',
  'communication.moderation.triage',
  'communication.moderation.decide',
  'communication.moderation.appeal.resolve',
  'communication.moderation.restrict',
  'communication.moderation.restore',
] as const;
const AT_SCHOOL = [
  'communication.outbox.read',
  'communication.emergency.initiate',
  'communication.emergency.confirm',
  'communication.emergency.exception',
  'communication.emergency.escalate',
  'communication.emergency.cancel',
  'communication.emergency.close',
] as const;
const ALL = [...TENANT_WIDE, ...AT_SCHOOL];

async function build() {
  const grants = new FakeGrants();
  const admission = new FakeAdmission();
  const prisma = schoolTable();
  const moduleRef = await Test.createTestingModule({
    providers: [
      CommSafetyCapabilitiesService,
      { provide: PrismaService, useValue: prisma },
      { provide: COMM_CAPABILITY_GRANTS, useValue: grants },
      { provide: COMM_EMERGENCY_ADMISSION, useValue: admission },
    ],
  }).compile();
  return {
    service: moduleRef.get(CommSafetyCapabilitiesService),
    grants,
    admission,
    prisma,
  };
}

const scopeOf = (capability: (typeof ALL)[number]) =>
  (TENANT_WIDE as readonly string[]).includes(capability) ? null : SCHOOL;

/** No school capability was asked, and nothing was asked at a school. */
function expectOnlyTenantWideAsked(grants: FakeGrants): void {
  expect([...new Set(grants.asked.map((r) => r.capability))]).toEqual(
    TENANT_WIDE,
  );
  expect([...new Set(grants.asked.map((r) => r.organizationId))]).toEqual([
    null,
  ]);
}

describe('FR-027 communication safety capability projection', () => {
  afterEach(() => jest.restoreAllMocks());

  describe('AC1 populated: a granted caller is told that capability and no other', () => {
    it.each(ALL)('FR-027 AC1 publishes exactly %s', async (capability) => {
      const { service, grants } = await build();
      grants.grant(capability, scopeOf(capability));
      await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
        capabilities: [capability],
        undetermined: [],
      });
    });

    it.each(ALL)(
      'FR-027 AC1 does not publish %s from a grant at another scope, school, tenant or actor',
      async (capability) => {
        const { service, grants } = await build();
        const scope = scopeOf(capability);
        grants.grant(capability, scope === null ? SCHOOL : null);
        grants.grant(capability, SECOND_SCHOOL);
        grants.grant(capability, scope, { tenantId: OTHER_TENANT });
        grants.grant(capability, scope, { actorId: OTHER_ACTOR });
        await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
          capabilities: [],
          undetermined: [],
        });
      },
    );

    it('FR-027 AC1 asks the grant source once per capability at its own scope', async () => {
      const { service, grants } = await build();
      await service.read(TENANT, ACTOR, SCHOOL);
      expect(grants.asked).toEqual(
        ALL.map((capability) => ({
          tenantId: TENANT,
          organizationId: scopeOf(capability),
          actorId: ACTOR,
          capability,
        })),
      );
    });
  });

  it('FR-027 AC2 a signed-in caller with no grant gets an explicit empty set and writes no denial log', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn');
    const { service } = await build();
    await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
      capabilities: [],
      undetermined: [],
    });
    expect(warn).not.toHaveBeenCalled();
  });

  describe('AC4 stale or revoked grants', () => {
    it('FR-027 AC4 a grant withdrawn before the read is not published', async () => {
      const { service, grants } = await build();
      grants.grant('communication.report', null);
      await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
        capabilities: ['communication.report'],
        undetermined: [],
      });
      grants.held.clear();
      await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
        capabilities: [],
        undetermined: [],
      });
    });

    it('FR-027 AC4 a grant the source withdraws during the read is not published', async () => {
      const { service, grants } = await build();
      let answers = 0;
      jest
        .spyOn(grants, 'isGranted')
        .mockImplementation((request) =>
          Promise.resolve(
            request.capability === 'communication.block' && ++answers === 1,
          ),
        );
      await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
        capabilities: [],
        undetermined: [],
      });
    });
  });

  describe('AC3 denied: a school that is not the tenant’s', () => {
    it.each([
      ['another tenant’s school', FOREIGN_SCHOOL],
      ['an unknown school', UNKNOWN_SCHOOL],
    ])(
      'FR-027 AC3 refuses %s with RESOURCE.NOT_FOUND before any authority is asked',
      async (_label, school) => {
        const { service, grants, admission } = await build();
        // Even a grant source that would say yes is never consulted.
        jest.spyOn(grants, 'isGranted').mockResolvedValue(true);
        const refusal = await service
          .read(TENANT, ACTOR, school)
          .then(() => null)
          .catch((error: unknown) => error);
        expect(refusal).toBeInstanceOf(DomainException);
        expect(refusal).toMatchObject({
          code: 'RESOURCE.NOT_FOUND',
          status: 404,
          message: 'School unavailable',
        });
        expect(grants.isGranted).not.toHaveBeenCalled();
        expect(admission.asked).toEqual([]);
      },
    );
  });

  describe('AC7 school lookup predicates', () => {
    it('FR-027 AC7 looks the school up by its id and the session tenant', async () => {
      const { service, prisma } = await build();
      await service.read(TENANT, ACTOR, SECOND_SCHOOL);
      expect(prisma.organizations.findFirst.mock.calls).toEqual([
        [
          {
            where: { id: SECOND_SCHOOL, tenant_id: TENANT },
            select: { id: true },
          },
        ],
      ]);
    });
  });

  describe('AC5 no school to ask at', () => {
    it('FR-027 AC5 without a named school the school-scoped capabilities are undetermined, never empty', async () => {
      const { service, grants, prisma } = await build();
      grants.grant('communication.report', null);
      await expect(service.read(TENANT, ACTOR)).resolves.toEqual({
        capabilities: ['communication.report'],
        undetermined: AT_SCHOOL,
      });
      expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
      expectOnlyTenantWideAsked(grants);
    });

    it('FR-027 AC5 a school lookup that fails leaves the school-scoped capabilities undetermined', async () => {
      const { service, grants, prisma } = await build();
      grants.grant('communication.report', null);
      grants.grant('communication.outbox.read', SCHOOL);
      prisma.organizations.findFirst.mockRejectedValue(
        new Error('database unavailable'),
      );
      await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
        capabilities: ['communication.report'],
        undetermined: AT_SCHOOL,
      });
      expectOnlyTenantWideAsked(grants);
    });
  });

  describe('AC5 indeterminate authority', () => {
    it.each(ALL)(
      'FR-027 AC5 reports %s as undetermined when its grant source call fails, and grants nothing for it',
      async (capability) => {
        const { service, grants } = await build();
        grants.grant(capability, scopeOf(capability));
        grants.broken.add(capability);
        await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
          capabilities: [],
          undetermined: [capability],
        });
      },
    );

    it('FR-027 AC5 keeps the determinable capabilities when one source call fails', async () => {
      const { service, grants } = await build();
      grants.grant('communication.report', null);
      grants.broken.add('communication.block');
      await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
        capabilities: ['communication.report'],
        undetermined: ['communication.block'],
      });
    });

    it('FR-027 AC5 a source that throws before returning a promise is undetermined too', async () => {
      const { service, grants } = await build();
      jest.spyOn(grants, 'isGranted').mockImplementation(() => {
        throw new Error('grant source unavailable');
      });
      await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
        capabilities: [],
        undetermined: ALL,
      });
    });

    it('FR-027 AC5 a source that fails on the confirming call is undetermined, not granted', async () => {
      const { service, grants } = await build();
      let answers = 0;
      jest.spyOn(grants, 'isGranted').mockImplementation((request) => {
        if (request.capability !== 'communication.block') {
          return Promise.resolve(false);
        }
        return ++answers === 1
          ? Promise.resolve(true)
          : Promise.reject(new Error('grant source unavailable'));
      });
      await expect(service.read(TENANT, ACTOR, SCHOOL)).resolves.toEqual({
        capabilities: [],
        undetermined: ['communication.block'],
      });
    });
  });
});
