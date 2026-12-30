/**
 * Branch coverage for ict-devices-custody.helper.ts refusal and edge lines:
 * the intent/asset-tag/sequence unique-violation catches of both atomic
 * writers, the lost compare-and-set with and without a latest row, and the
 * replay lookup's digest conflict. The happy paths live in FR-011/US-20.2.
 */
import { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import {
  correctCustodyAtomically,
  registerDeviceAtomically,
  replayRegisterIntent,
  type IctCustodyInput,
  type IctRegisterInput,
} from './ict-devices-custody.helper';
import type { IctDeviceRow } from './ict-devices-projection.helper';

const WHEN = new Date('2026-05-01T00:00:00.000Z');

function uniqueOn(...target: string[]) {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target },
  });
}

const registerInput: IctRegisterInput = {
  tenantId: 't1',
  actorId: 'u1',
  organizationId: 'org-1',
  intentId: 'i1',
  digest: 'dg-1',
  assetTag: 'LAP-1',
  type: 'laptop',
  status: 'active',
  location: null,
  custodianId: 'person-1',
};

const deviceRow = (over: Partial<IctDeviceRow> = {}): IctDeviceRow => ({
  id: 'dev-1',
  organization_id: 'org-1',
  asset_tag: 'LAP-1',
  type: 'laptop',
  status: 'active',
  current_custodian_id: 'alice',
  location: null,
  version: 1,
  created_at: WHEN,
  updated_at: WHEN,
  ...over,
});

const custodyInput: IctCustodyInput = {
  tenantId: 't1',
  actorId: 'u1',
  intentId: 'i2',
  digest: 'dg-2',
  expectedVersion: 1,
  toCustodianId: 'bob',
  reason: 'swap',
};

const priorDevice = {
  id: 'dev-1',
  organization_id: 'org-1',
  asset_tag: 'LAP-1',
  type: 'laptop',
  status: 'active',
  current_custodian_id: 'person-1',
  location: null,
  version: 1,
  created_at: WHEN,
  updated_at: WHEN,
};

const priorEvent = {
  id: 'evt-1',
  device_id: 'dev-1',
  sequence_no: 1,
  from_custodian_id: null,
  to_custodian_id: 'person-1',
  effective_at: WHEN,
  reason: 'registered',
  actor_id: 'u1',
};

const mkPrisma = (tx: Record<string, unknown>) => ({
  $transaction: jest.fn((cb: (client: unknown) => unknown) => cb(tx)),
});

/**
 * A real AuditService whose only used method is a spy: the helpers only ever
 * call logAwait, so the stored prisma double is never reached.
 */
const auditDouble = (): AuditService => {
  const audit = new AuditService(asPrisma({}));
  jest.spyOn(audit, 'logAwait').mockResolvedValue(undefined);
  return audit;
};

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return error as DomainException;
  }
  return null;
};

describe('ict-devices-custody refusal and edge branches', () => {
  describe('registerDeviceAtomically', () => {
    it('answers the concurrent intent twin with null and writes no audit', async () => {
      const create = jest
        .fn()
        .mockRejectedValue(uniqueOn('tenant_id', 'intent_id'));
      const audit = auditDouble();
      await expect(
        registerDeviceAtomically(
          asPrisma(mkPrisma({ ict_devices: { create } })),
          audit,
          registerInput,
        ),
      ).resolves.toBeNull();
      expect(create).toHaveBeenCalledTimes(1);
      expect(create.mock.calls[0][0].data).toMatchObject({
        tenant_id: 't1',
        organization_id: 'org-1',
        asset_tag: 'LAP-1',
        intent_id: 'i1',
        intent_digest: 'dg-1',
        version: 1,
      });
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('refuses a duplicate asset tag with the registered conflict', async () => {
      const create = jest
        .fn()
        .mockRejectedValue(uniqueOn('tenant_id', 'asset_tag'));
      const audit = auditDouble();
      const error = await refusal(
        registerDeviceAtomically(
          asPrisma(mkPrisma({ ict_devices: { create } })),
          audit,
          registerInput,
        ),
      );
      expect(error?.code).toBe(ErrorCode.ICT_ASSET_TAG_CONFLICT);
      expect(error?.getStatus()).toBe(409);
      expect(error?.getResponse()).toMatchObject({
        message: 'A device with this asset tag is already registered',
      });
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('rethrows any other registration failure unchanged', async () => {
      const boom = new Error('boom');
      const create = jest.fn().mockRejectedValue(boom);
      const audit = auditDouble();
      await expect(
        registerDeviceAtomically(
          asPrisma(mkPrisma({ ict_devices: { create } })),
          audit,
          registerInput,
        ),
      ).rejects.toBe(boom);
      expect(audit.logAwait).not.toHaveBeenCalled();
    });
  });

  describe('correctCustodyAtomically', () => {
    it('answers the latest committed custody when the compare-and-set loses', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 0 });
      const findFirst = jest.fn().mockResolvedValue({
        id: 'dev-1',
        organization_id: 'org-1',
        version: 3,
        current_custodian_id: 'carol',
      });
      const eventsCreate = jest.fn();
      const tx = {
        ict_devices: { updateMany, findFirst },
        ict_device_custody_events: { create: eventsCreate },
      };
      const audit = auditDouble();
      const error = await refusal(
        correctCustodyAtomically(
          asPrisma(mkPrisma(tx)),
          audit,
          deviceRow(),
          custodyInput,
        ),
      );
      expect(error?.code).toBe(ErrorCode.ICT_VERSION_CONFLICT);
      expect(error?.getStatus()).toBe(409);
      expect(error?.details).toEqual({
        current_version: 3,
        current_custodian_id: 'carol',
      });
      expect(updateMany).toHaveBeenCalledWith({
        where: {
          id: 'dev-1',
          tenant_id: 't1',
          organization_id: 'org-1',
          version: 1,
        },
        data: {
          current_custodian_id: 'bob',
          version: 2,
          updated_at: expect.any(Date),
        },
      });
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'dev-1', tenant_id: 't1', organization_id: 'org-1' },
        }),
      );
      expect(eventsCreate).not.toHaveBeenCalled();
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('falls back to the read device row when the latest row is gone', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 0 });
      const tx = {
        ict_devices: {
          updateMany,
          findFirst: jest.fn().mockResolvedValue(null),
        },
        ict_device_custody_events: { create: jest.fn() },
      };
      const error = await refusal(
        correctCustodyAtomically(
          asPrisma(mkPrisma(tx)),
          auditDouble(),
          deviceRow(),
          custodyInput,
        ),
      );
      expect(error?.code).toBe(ErrorCode.ICT_VERSION_CONFLICT);
      expect(error?.details).toEqual({
        current_version: 1,
        current_custodian_id: 'alice',
      });
    });

    it('answers null when the intent twin committed and writes no audit', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const eventsCreate = jest
        .fn()
        .mockRejectedValue(uniqueOn('tenant_id', 'intent_id'));
      const tx = {
        ict_devices: { updateMany, findFirst: jest.fn() },
        ict_device_custody_events: { create: eventsCreate },
      };
      const audit = auditDouble();
      await expect(
        correctCustodyAtomically(
          asPrisma(mkPrisma(tx)),
          audit,
          deviceRow(),
          custodyInput,
        ),
      ).resolves.toBeNull();
      expect(eventsCreate).toHaveBeenCalledTimes(1);
      expect(eventsCreate.mock.calls[0][0].data).toMatchObject({
        tenant_id: 't1',
        organization_id: 'org-1',
        device_id: 'dev-1',
        sequence_no: 2,
        from_custodian_id: 'alice',
        to_custodian_id: 'bob',
        reason: 'swap',
        actor_id: 'u1',
        intent_id: 'i2',
        intent_digest: 'dg-2',
      });
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('reports the version conflict when the sequence key collides', async () => {
      const tx = {
        ict_devices: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findFirst: jest.fn(),
        },
        ict_device_custody_events: {
          create: jest
            .fn()
            .mockRejectedValue(uniqueOn('device_id', 'sequence_no')),
        },
      };
      const error = await refusal(
        correctCustodyAtomically(
          asPrisma(mkPrisma(tx)),
          auditDouble(),
          deviceRow(),
          custodyInput,
        ),
      );
      expect(error?.code).toBe(ErrorCode.ICT_VERSION_CONFLICT);
      expect(error?.getStatus()).toBe(409);
      expect(error?.details).toEqual({
        current_version: 1,
        current_custodian_id: 'alice',
      });
    });

    it('rethrows any other correction failure unchanged', async () => {
      const boom = new Error('boom');
      const tx = {
        ict_devices: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findFirst: jest.fn(),
        },
        ict_device_custody_events: {
          create: jest.fn().mockRejectedValue(boom),
        },
      };
      await expect(
        correctCustodyAtomically(
          asPrisma(mkPrisma(tx)),
          auditDouble(),
          deviceRow(),
          custodyInput,
        ),
      ).rejects.toBe(boom);
    });
  });

  describe('replayRegisterIntent', () => {
    it('conflicts when the intent carries a different digest and reads no event', async () => {
      const findFirst = jest
        .fn()
        .mockResolvedValue({ ...priorDevice, intent_digest: 'other' });
      const eventsFindFirst = jest.fn();
      const prisma = {
        ict_devices: { findFirst },
        ict_device_custody_events: { findFirst: eventsFindFirst },
      };
      const error = await refusal(
        replayRegisterIntent(asPrisma(prisma), 't1', 'org-1', 'i1', 'dg-1'),
      );
      expect(error?.code).toBe(ErrorCode.ICT_INTENT_CONFLICT);
      expect(error?.getStatus()).toBe(409);
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', organization_id: 'org-1', intent_id: 'i1' },
        }),
      );
      expect(eventsFindFirst).not.toHaveBeenCalled();
    });

    it('answers not-yet-run with null when no device carries the intent', async () => {
      const eventsFindFirst = jest.fn();
      const prisma = {
        ict_devices: { findFirst: jest.fn().mockResolvedValue(null) },
        ict_device_custody_events: { findFirst: eventsFindFirst },
      };
      await expect(
        replayRegisterIntent(asPrisma(prisma), 't1', 'org-1', 'i1', 'dg-1'),
      ).resolves.toBeNull();
      expect(eventsFindFirst).not.toHaveBeenCalled();
    });

    it('returns the committed registration as a replay for the same digest', async () => {
      const eventsFindFirst = jest.fn().mockResolvedValue(priorEvent);
      const prisma = {
        ict_devices: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ ...priorDevice, intent_digest: 'dg-1' }),
        },
        ict_device_custody_events: { findFirst: eventsFindFirst },
      };
      const out = await replayRegisterIntent(
        asPrisma(prisma),
        't1',
        'org-1',
        'i1',
        'dg-1',
      );
      expect(out).toMatchObject({
        replayed: true,
        device: { id: 'dev-1', asset_tag: 'LAP-1' },
        custody_event: { id: 'evt-1', device_id: 'dev-1', sequence_no: 1 },
      });
      expect(eventsFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't1',
            organization_id: 'org-1',
            device_id: 'dev-1',
            intent_id: 'i1',
          },
        }),
      );
    });
  });
});
