import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { COMM_EMERGENCY_ADMISSION } from '../emergency/comm-emergency-admission';
import { COMM_CAPABILITY_GRANTS } from '../outbox/comm-capability-grants';
import { CommSafetyCapabilitiesService } from './comm-safety-capabilities.service';
import {
  ACTOR,
  FakeAdmission,
  FakeGrants,
  OTHER_ACTOR,
  OTHER_TENANT,
  SCHOOL,
  SECOND_SCHOOL,
  TENANT,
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
