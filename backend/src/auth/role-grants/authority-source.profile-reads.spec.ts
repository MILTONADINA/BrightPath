/** Feature 30 FR-052 / FR-054, AS-R2-AC6: the two profile reads of the source. */
import { Logger } from '@nestjs/common';
import { NOW, authorityWorld } from './authority-source.world.spec-helper';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('AS-R2-AC6 profile reads carry their own predicates', () => {
  it('reads the caller tenant under the verified tenant of the request', async () => {
    const world = authorityWorld();
    world.grant('school.create');
    await expect(
      world.resolver.holdsForCaller('p1', 'school.create', {
        request: world.request('t1'),
      }),
    ).resolves.toBe(true);
    expect(world.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'p1', tenant_id: 't1', archived_at: null },
      select: { tenant_id: true, status: true, archived_at: true },
    });
  });

  it('has no caller tenant without a request', async () => {
    const world = authorityWorld();
    world.grant('school.create');
    await expect(
      world.resolver.holdsForCaller('p1', 'school.create'),
    ).resolves.toBe(false);
    expect(world.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('reads the operator profile as tenant-less', async () => {
    const world = authorityWorld();
    world.grant('saas.suspend');
    await expect(world.ask('saas.suspend', 'op-1')).resolves.toEqual({
      granted: true,
    });
    expect(world.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'op-1', tenant_id: null, archived_at: null },
      select: { status: true, archived_at: true },
    });
  });

  it('refuses a rostered operator whose profile belongs to a tenant', async () => {
    const world = authorityWorld();
    world.grant('saas.suspend');
    world.state.profiles[1].tenant_id = 't1';
    await expect(world.ask('saas.suspend', 'op-1')).resolves.toEqual({
      granted: false,
      reason: 'PROFILE_NOT_LIVE',
    });
  });
});
