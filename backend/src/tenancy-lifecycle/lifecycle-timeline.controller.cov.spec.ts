import { plainToInstance } from 'class-transformer';
import {
  LifecycleTimelineController,
  TenancyLifecycleTimelineQueryDto,
} from './lifecycle-timeline.controller';

describe('LifecycleTimelineController', () => {
  it('coerces the page size and asks the authority before reading', async () => {
    const query = plainToInstance(TenancyLifecycleTimelineQueryDto, {
      limit: '5',
    });
    expect(query.limit).toBe(5);
    const authority = { assertGranted: jest.fn().mockResolvedValue(undefined) };
    const timeline = {
      page: jest.fn().mockResolvedValue({ items: [], next_cursor: null }),
    };
    const controller = new LifecycleTimelineController(
      authority as never,
      timeline as never,
    );
    const req = { user: { sub: 'user-test-1', tenant_id: 'tenant-test-1' } };
    await expect(
      controller.list('tenant-test-1', query, req as never),
    ).resolves.toEqual({
      items: [],
      next_cursor: null,
      pagination: 'LIVE_KEYSET',
    });
    expect(authority.assertGranted).toHaveBeenCalledWith(
      'user-test-1',
      'tenant.lifecycle.read',
      req,
      'tenant-test-1',
    );
    expect(timeline.page).toHaveBeenCalledWith('tenant-test-1', 5, undefined);
  });
});
