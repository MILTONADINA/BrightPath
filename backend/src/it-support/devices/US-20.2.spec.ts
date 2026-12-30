/**
 * US-20.2: register and correct ICT devices with custody history.
 * Independent test: register a device, then change its custodian: the earlier
 * custody remains readable in history, the current predicate is the new
 * custodian, and no credential or private device content is stored or
 * returned. Also SC-004 (replaying the same change intent produces exactly one
 * new custody row) and the re-assignment Edge Case (two quick transitions are
 * kept in order; the current custodian is the last committed one).
 */
import { randomUUID } from 'node:crypto';
import { HttpException } from '@nestjs/common';
import { ICT_CAPABILITY } from '../../common/capabilities/ict-support.capabilities';
import { IctDevicesService } from './ict-devices.service';
import {
  createFakeAudit,
  createFakeIctPrisma,
  grantSourceFor,
} from './ict-devices.fake-prisma';

const TENANT = randomUUID();
const S1 = randomUUID();
const TECH = randomUUID();
const ALICE = randomUUID();
const BOB = randomUUID();
const CAROL = randomUUID();
const actor = { tenantId: TENANT, actorId: TECH };

function setup() {
  const { prisma, state } = createFakeIctPrisma();
  state.organizations.push({ id: S1, tenant_id: TENANT });
  for (const user of [ALICE, BOB, CAROL]) {
    state.user_roles.push({
      id: randomUUID(),
      user_id: user,
      tenant_id: TENANT,
      organization_id: S1,
      role: 'teacher',
    });
  }
  const grants = grantSourceFor(TECH, [
    { capability: ICT_CAPABILITY.INVENTORY_READ, organization_id: S1 },
    { capability: ICT_CAPABILITY.INVENTORY_WRITE, organization_id: S1 },
  ]);
  const service = new IctDevicesService(
    prisma as never,
    createFakeAudit() as never,
    grants as never,
  );
  return { service, state };
}

async function register(
  service: IctDevicesService,
  custodian: string | null = ALICE,
) {
  return service.registerDevice(actor, {
    intent_id: randomUUID(),
    organization_id: S1,
    asset_tag: 'LAP-0042',
    type: 'laptop',
    status: 'active',
    location: null,
    custodian_id: custodian,
  });
}

describe('US-20.2 register and correct ICT devices with custody history', () => {
  it('keeps the earlier custody readable after a change; current custodian is the new one', async () => {
    const { service } = setup();
    const { device } = await register(service);
    const changed = await service.correctCustody(actor, device.id, {
      intent_id: randomUUID(),
      expected_version: 1,
      to_custodian_id: BOB,
      reason: 'Reassigned to Bob',
    });
    expect(changed.device.current_custodian_id).toBe(BOB);
    expect(changed.device.version).toBe(2);

    const history = await service.listCustodyEvents(actor, device.id, {});
    expect(
      history.data.map((e) => [
        e.sequence_no,
        e.from_custodian_id,
        e.to_custodian_id,
      ]),
    ).toEqual([
      [1, null, ALICE],
      [2, ALICE, BOB],
    ]);
    expect(history.data.every((e) => e.actor_id === TECH)).toBe(true);
    const list = await service.listDevices(actor, {});
    expect(list.data[0].current_custodian_id).toBe(BOB);
  });

  it('replaying the same custody intent yields exactly one event and the first outcome', async () => {
    const { service, state } = setup();
    const { device } = await register(service);
    const body = {
      intent_id: randomUUID(),
      expected_version: 1,
      to_custodian_id: BOB,
      reason: 'Swap',
    };
    const first = await service.correctCustody(actor, device.id, body);
    const second = await service.correctCustody(actor, device.id, body);
    expect(second.replayed).toBe(true);
    expect(second.custody_event?.id).toBe(first.custody_event?.id);
    expect(
      state.ict_device_custody_events.filter(
        (e) => e.intent_id === body.intent_id,
      ),
    ).toHaveLength(1);
    expect(
      state.audit_logs.filter(
        (a) => a.resource_type === 'ict.device.custody_changed',
      ),
    ).toHaveLength(1);
  });

  it('replaying a registration intent creates no second device', async () => {
    const { service, state } = setup();
    const body = {
      intent_id: randomUUID(),
      organization_id: S1,
      asset_tag: 'TAB-7',
      type: 'tablet',
      status: 'active' as const,
      location: 'Lab',
      custodian_id: ALICE,
    };
    const first = await service.registerDevice(actor, body);
    const again = await service.registerDevice(actor, body);
    expect(again.replayed).toBe(true);
    expect(again.device.id).toBe(first.device.id);
    expect(state.ict_devices).toHaveLength(1);
    expect(state.ict_device_custody_events).toHaveLength(1);
  });

  it('reusing an intent id for a different change is a conflict with no effect', async () => {
    const { service, state } = setup();
    const { device } = await register(service);
    const intent = randomUUID();
    await service.correctCustody(actor, device.id, {
      intent_id: intent,
      expected_version: 1,
      to_custodian_id: BOB,
      reason: 'A',
    });
    const error = await service
      .correctCustody(actor, device.id, {
        intent_id: intent,
        expected_version: 2,
        to_custodian_id: CAROL,
        reason: 'B',
      })
      .then(
        () => null,
        (e: HttpException) => e,
      );
    expect(error?.getStatus()).toBe(409);
    expect(state.ict_device_custody_events).toHaveLength(2);
  });

  it('two quick re-assignments are both retained in order; a stale third loses with the latest custodian', async () => {
    const { service, state } = setup();
    const { device } = await register(service);
    await service.correctCustody(actor, device.id, {
      intent_id: randomUUID(),
      expected_version: 1,
      to_custodian_id: BOB,
      reason: 'first',
    });
    await service.correctCustody(actor, device.id, {
      intent_id: randomUUID(),
      expected_version: 2,
      to_custodian_id: CAROL,
      reason: 'second',
    });
    const stale = await service
      .correctCustody(actor, device.id, {
        intent_id: randomUUID(),
        expected_version: 2,
        to_custodian_id: ALICE,
        reason: 'late',
      })
      .then(
        () => null,
        (e: HttpException) => e,
      );
    expect(stale?.getStatus()).toBe(409);
    expect(
      (stale?.getResponse() as { details: Record<string, unknown> }).details,
    ).toEqual({
      current_version: 3,
      current_custodian_id: CAROL,
    });
    const history = await service.listCustodyEvents(actor, device.id, {});
    expect(history.data.map((e) => e.to_custodian_id)).toEqual([
      ALICE,
      BOB,
      CAROL,
    ]);
    expect(state.ict_devices[0].current_custodian_id).toBe(CAROL);
  });

  it('pages custody history in order with a keyset cursor (limit bound respected)', async () => {
    const { service } = setup();
    const { device } = await register(service);
    const people = [BOB, CAROL, ALICE, BOB];
    for (const [i, person] of people.entries()) {
      await service.correctCustody(actor, device.id, {
        intent_id: randomUUID(),
        expected_version: i + 1,
        to_custodian_id: person,
        reason: `step ${i}`,
      });
    }
    const first = await service.listCustodyEvents(actor, device.id, {
      limit: 2,
    });
    expect(first.data.map((e) => e.sequence_no)).toEqual([1, 2]);
    expect(first.meta).toMatchObject({ total: 5, hasMore: true });
    const second = await service.listCustodyEvents(actor, device.id, {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(second.data.map((e) => e.sequence_no)).toEqual([3, 4]);
    const third = await service.listCustodyEvents(actor, device.id, {
      limit: 2,
      after: second.meta.nextCursor!,
    });
    expect(third.data.map((e) => e.sequence_no)).toEqual([5]);
    expect(third.meta.nextCursor).toBeNull();
  });

  it('returning a device to store records the transition to no custodian', async () => {
    const { service } = setup();
    const { device } = await register(service);
    const back = await service.correctCustody(actor, device.id, {
      intent_id: randomUUID(),
      expected_version: 1,
      to_custodian_id: null,
      reason: 'Returned',
    });
    expect(back.device.current_custodian_id).toBeNull();
    expect(back.custody_event).toMatchObject({
      from_custodian_id: ALICE,
      to_custodian_id: null,
    });
  });

  it('stores and returns no credential or private device content anywhere in the journey', async () => {
    const { service, state } = setup();
    const { device } = await register(service);
    await service.correctCustody(actor, device.id, {
      intent_id: randomUUID(),
      expected_version: 1,
      to_custodian_id: BOB,
      reason: 'Swap',
    });
    const columns = new Set([
      ...state.ict_devices.flatMap(Object.keys),
      ...state.ict_device_custody_events.flatMap(Object.keys),
    ]);
    for (const banned of [
      'password',
      'credential',
      'token',
      'serial_number',
      'mac_address',
      'ip_address',
      'notes',
      'os',
    ]) {
      expect(columns.has(banned)).toBe(false);
    }
  });
});
