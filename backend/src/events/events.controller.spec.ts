import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { EventsController } from './events.controller';
import type { EventsService } from './events.service';

describe('EventsController', () => {
  const response = {
    events: [],
    next_cursor: 'opaque',
    has_more: false,
    resync_required: false,
    retry_after_ms: 10_000,
  };

  it('requires bearer authentication while allowing every active tenant role', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, EventsController)).toEqual([
      SupabaseGuard,
      RolesGuard,
    ]);
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, EventsController)).toBe(true);
  });

  it('derives tenant and user only from the authenticated request', async () => {
    const list = jest.fn().mockResolvedValue(response);
    const controller = new EventsController({
      list,
    } as unknown as EventsService);
    const query = { after: 'opaque', limit: 5 };

    await expect(
      controller.list(query, {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
      } as never),
    ).resolves.toBe(response);
    expect(list).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', userId: 'user-1' },
      query,
    );
  });

  it('supports the normalized userId claim populated by the auth guard', async () => {
    const list = jest.fn().mockResolvedValue(response);
    const controller = new EventsController({
      list,
    } as unknown as EventsService);
    await controller.list({ limit: 25 }, {
      user: { userId: 'user-1', tenant_id: 'tenant-1' },
    } as never);
    expect(list).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', userId: 'user-1' },
      { limit: 25 },
    );
  });

  it.each([{ sub: 'user-1' }, { tenant_id: 'tenant-1' }, undefined])(
    'fails closed for an unbound principal: %p',
    (user) => {
      const controller = new EventsController({ list: jest.fn() } as never);
      expect(() => controller.list({ limit: 25 }, { user } as never)).toThrow(
        ForbiddenException,
      );
    },
  );
});
