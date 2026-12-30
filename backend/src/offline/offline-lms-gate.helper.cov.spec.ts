import { plainToInstance } from 'class-transformer';
import { ErrorCode } from '../common/errors/error-codes';
import { FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE } from '../common/graph-lms-offline-experience-policy-helper';
import { requestDigest } from '../lms/lms-offline-experience.helper';
import {
  LmsOfflinePackDownloadDto,
  LmsOfflinePackListQueryDto,
  OfflineLmsPackGate,
  operationDisabled,
} from './offline-lms-gate.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const PACK = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const LEASE = '77777777-7777-4777-8777-777777777777';
const actor = { tenantId: TENANT, actorId: ACTOR };
const dto: LmsOfflinePackDownloadDto = {
  intent_id: INTENT,
  organization_id: ORG,
  device_id: 'device-1',
} as LmsOfflinePackDownloadDto;
const digest = requestDigest('lms.offline.pack.download', actor, {
  pack_id: PACK,
  intent_id: INTENT,
  organization_id: ORG,
  device_id: 'device-1',
});

function gate(prisma: unknown, capability: unknown = { has: jest.fn() }) {
  const audit = { log: jest.fn() };
  const instance = new OfflineLmsPackGate(
    prisma as never,
    audit as never,
    capability as never,
    FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE as never,
    {} as never,
  );
  return { instance, audit, capability };
}

describe('offline LMS pack gate remaining branches', () => {
  it('builds the disabled-operation body with the registered code', () => {
    const body = operationDisabled().getResponse() as Record<string, unknown>;
    expect(body).toMatchObject({
      statusCode: 404,
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
  });

  it('coerces the list query paging values to numbers', () => {
    const query = plainToInstance(LmsOfflinePackListQueryDto, {
      limit: '25',
      offset: '50',
    });
    expect(query.limit).toBe(25);
    expect(query.offset).toBe(50);
  });

  it('returns the school when the capability is granted', async () => {
    const { instance, capability, audit } = gate(
      {},
      { has: jest.fn().mockResolvedValue(true) },
    );
    await expect(
      instance.assertSchoolGrant(actor, ORG, 'lms.offline.pack.download'),
    ).resolves.toBe(ORG);
    expect((capability as { has: jest.Mock }).has).toHaveBeenCalledWith(
      TENANT,
      ORG,
      ACTOR,
      'lms.offline.preload.authorize',
    );
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('replays the write once when a concurrent intent committed first', async () => {
    const result = { status: 'downloaded' };
    const $transaction = jest
      .fn()
      .mockRejectedValueOnce({ code: 'P2010', meta: { code: '23505' } })
      .mockResolvedValueOnce(result);
    const { instance } = gate({ $transaction });
    await expect(instance.download(actor, PACK, dto)).resolves.toBe(result);
    expect($transaction).toHaveBeenCalledTimes(2);
  });

  it('rethrows a failure that is not a unique violation', async () => {
    const $transaction = jest.fn().mockRejectedValue('boom');
    const { instance } = gate({ $transaction });
    await expect(instance.download(actor, PACK, dto)).rejects.toBe('boom');
    expect($transaction).toHaveBeenCalledTimes(1);
  });

  const txWith = (prior: unknown[], lease: unknown) => ({
    $queryRaw: jest.fn().mockResolvedValue(prior),
    lms_offline_leases: { findFirst: jest.fn().mockResolvedValue(lease) },
  });
  const run = (tx: unknown) =>
    gate({
      $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    }).instance.download(actor, PACK, dto);

  it('answers not found when the replayed intent has no lease', async () => {
    await expect(
      run(txWith([{ lease_id: null, request_digest: digest }], null)),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('answers not found when the replayed lease no longer belongs to the caller', async () => {
    const tx = txWith([{ lease_id: LEASE, request_digest: digest }], null);
    await expect(run(tx)).rejects.toMatchObject({ status: 404 });
    expect(tx.lms_offline_leases.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: ORG,
          principal_id: ACTOR,
          id: LEASE,
        },
      }),
    );
  });
});
