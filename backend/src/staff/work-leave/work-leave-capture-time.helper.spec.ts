import { Prisma } from '@prisma/client';
import {
  readCaptureCapabilities,
  recordCardObservation,
  recordRestrictedObservation,
} from './work-leave-capture.helper';
import { recordManualObservation } from './work-leave-time.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  OTHER_ORG,
  STAFF_ID,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const obsRow = (over: Record<string, unknown> = {}) => ({
  id: 'o1',
  staff_id: STAFF_ID,
  source: 'MANUAL',
  direction: 'IN',
  observed_at: new Date('2026-03-02T08:00:00Z'),
  work_date: new Date('2026-03-02'),
  state: 'ACCEPTED',
  corrects_id: null,
  device_skew_ms: null,
  created_at: new Date('2026-03-02T08:00:01Z'),
  ...over,
});

describe('restricted capture channels', () => {
  const body = {
    intent_id: uuid(1),
    staff_id: STAFF_ID,
    direction: 'IN',
    work_date: '2026-03-02',
  } as never;
  const admitted = {
    id: 'cap-1',
    channel: 'LOCATION',
    enabled: true,
    impact_assessment_id: 'ia',
    accessible_alternative_id: 'alt',
  };

  it('is not admitted without both approval ids', async () => {
    const f = fakeDeps();
    f.prisma.capture_capabilities.findFirst.mockResolvedValue({
      ...admitted,
      accessible_alternative_id: null,
    });
    await expect(
      recordRestrictedObservation(f.deps, actor, 'LOCATION', body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.NOT_ADMITTED' });
    expect(f.prisma.time_observations.create).not.toHaveBeenCalled();
  });

  it('records an admitted observation with no device data, and replays the same intent', async () => {
    const f = fakeDeps();
    f.prisma.capture_capabilities.findFirst.mockResolvedValue(admitted);
    await recordRestrictedObservation(f.deps, actor, 'LOCATION', body);
    expect(
      f.prisma.time_observations.create.mock.calls[0][0].data,
    ).toMatchObject({
      source: 'LOCATION',
      device_or_card_ref: null,
      capture_nonce: null,
      device_skew_ms: null,
      capture_capability_id: 'cap-1',
    });
    expect(auditedTypes(f.audit)).toEqual(['time.observation.recorded']);
    f.prisma.time_observations.findFirst.mockResolvedValue({
      ...obsRow({ source: 'LOCATION' }),
      request_digest: requestDigest({
        channel: 'LOCATION',
        ...(body as object),
      }),
    });
    await expect(
      recordRestrictedObservation(f.deps, actor, 'LOCATION', body),
    ).resolves.toMatchObject({ id: 'o1' });
    expect(f.prisma.time_observations.create).toHaveBeenCalledTimes(1);
  });

  it('a concurrently consumed capture is refused as an untrusted replay; other errors propagate', async () => {
    const f = fakeDeps();
    f.prisma.capture_capabilities.findFirst.mockResolvedValue(admitted);
    f.prisma.time_observations.create.mockRejectedValueOnce(p2002());
    await expect(
      recordRestrictedObservation(f.deps, actor, 'BIOMETRIC', body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.UNTRUSTED' });
    expect(auditedTypes(f.audit)[0]).toContain(
      'time.capture.biometric.untrusted_replay',
    );
    f.prisma.time_observations.create.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(
      recordRestrictedObservation(f.deps, actor, 'BIOMETRIC', body),
    ).rejects.toThrow('db down');
  });
});

describe('card capture replay', () => {
  it('returns the stored observation for the same intent without consulting the card port', async () => {
    const f = fakeDeps();
    const body = {
      intent_id: uuid(2),
      staff_id: STAFF_ID,
      direction: 'IN',
      work_date: '2026-03-02',
      card_ref: 'CARD-1',
      read_id: 'read-1',
      device_time: '2026-03-02T08:00:00Z',
    } as never;
    f.prisma.capture_capabilities.findFirst.mockResolvedValue({
      id: 'cap',
      enabled: true,
    });
    f.prisma.time_observations.findFirst.mockResolvedValue({
      ...obsRow({ source: 'CARD' }),
      request_digest: requestDigest(body),
    });
    const holder = jest.fn();
    (f.deps as unknown as { ports: { card: unknown } }).ports.card = {
      currentHolder: holder,
    };
    await expect(
      recordCardObservation(f.deps, actor, body),
    ).resolves.toMatchObject({ id: 'o1' });
    expect(holder).not.toHaveBeenCalled();
  });
});

describe('readCaptureCapabilities', () => {
  it('reports manual always on and other channels by their admission', async () => {
    const f = fakeDeps();
    f.prisma.capture_capabilities.findMany.mockResolvedValue([
      { channel: 'QR', enabled: true },
      {
        channel: 'LOCATION',
        enabled: true,
        impact_assessment_id: null,
        accessible_alternative_id: null,
      },
    ]);
    const out = await readCaptureCapabilities(f.deps, actor, ORG);
    const by = Object.fromEntries(out.channels.map((c) => [c.channel, c]));
    expect(by.MANUAL.enabled).toBe(true);
    expect(by.QR.enabled).toBe(true);
    expect(by.CARD.enabled).toBe(false);
    expect(by.LOCATION).toMatchObject({
      enabled: false,
      requires: expect.stringContaining('impact assessment'),
    });
    expect(
      f.prisma.capture_capabilities.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT, organization_id: ORG });
  });

  it('refuses a school outside the actor scope', async () => {
    const f = fakeDeps();
    await expect(
      readCaptureCapabilities(f.deps, actor, OTHER_ORG),
    ).rejects.toBeDefined();
    expect(f.prisma.capture_capabilities.findMany).not.toHaveBeenCalled();
  });
});

describe('recordManualObservation', () => {
  const body = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: uuid(5),
      staff_id: STAFF_ID,
      direction: 'IN',
      observed_at: '2026-03-02T08:00:00Z',
      work_date: '2026-03-02',
      uncertainty_seconds: 60,
      entry_reason: 'forgot badge',
      ...over,
    }) as never;

  it('replays the stored observation for the same intent', async () => {
    const f = fakeDeps();
    f.prisma.time_observations.findFirst.mockResolvedValue({
      ...obsRow(),
      request_digest: requestDigest(body()),
    });
    await expect(
      recordManualObservation(f.deps, actor, body()),
    ).resolves.toMatchObject({ id: 'o1', record_kind: 'OBSERVED' });
    expect(f.prisma.time_observations.create).not.toHaveBeenCalled();
  });

  it('answers 404 for a correction of another staff observation', async () => {
    const f = fakeDeps();
    await expect(
      recordManualObservation(f.deps, actor, body({ corrects_id: 'foreign' })),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(f.prisma.time_observations.findFirst.mock.calls[1][0].where).toEqual(
      {
        id: 'foreign',
        tenant_id: TENANT,
        organization_id: ORG,
        staff_id: STAFF_ID,
      },
    );
  });

  it('a correction of an already-corrected observation is stale and audited; other errors propagate', async () => {
    const f = fakeDeps();
    f.prisma.time_observations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'orig' });
    f.prisma.time_observations.create.mockRejectedValueOnce(p2002());
    await expect(
      recordManualObservation(f.deps, actor, body({ corrects_id: 'orig' })),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    expect(auditedTypes(f.audit)[0]).toContain('time.observation');
    f.prisma.time_observations.create.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(
      recordManualObservation(f.deps, actor, body()),
    ).rejects.toThrow('db down');
  });
});
