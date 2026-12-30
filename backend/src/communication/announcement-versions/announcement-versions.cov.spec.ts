import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  DurableProcessAnnouncementHistoryQueryDto,
  DurableProcessAnnouncementLifecycleDto,
} from './dto/announcement-versions.dto';
import { AnnouncementVersionsController } from './announcement-versions.controller';
import { AnnouncementVersionsService } from './announcement-versions.service';

jest.mock(
  '../../common/capabilities/durable-process-release-comms.capabilities',
  () => ({
    ...jest.requireActual(
      '../../common/capabilities/durable-process-release-comms.capabilities',
    ),
    authorizeDurableCommsOperation: jest.fn(),
  }),
);

const UUID = '00000000-0000-4000-8000-000000000d01';

describe('announcement DTO numeric coercion', () => {
  it('coerces base_version strings to integers', () => {
    const dto = plainToInstance(DurableProcessAnnouncementLifecycleDto, {
      base_version: '3',
      intent_id: UUID,
    });
    expect(dto.base_version).toBe(3);
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('coerces history query numbers and rejects out-of-range limit', () => {
    const ok = plainToInstance(DurableProcessAnnouncementHistoryQueryDto, {
      before_version: '5',
      limit: '10',
    });
    expect(ok).toMatchObject({ before_version: 5, limit: 10 });
    expect(validateSync(ok)).toHaveLength(0);
    const bad = plainToInstance(DurableProcessAnnouncementHistoryQueryDto, {
      limit: '101',
    });
    expect(validateSync(bad).length).toBeGreaterThan(0);
  });
});

describe('AnnouncementVersionsController', () => {
  const svc = {
    publish: jest.fn().mockResolvedValue('p'),
    correct: jest.fn().mockResolvedValue('c'),
    withdraw: jest.fn().mockResolvedValue('w'),
    republish: jest.fn().mockResolvedValue('r'),
    history: jest.fn().mockResolvedValue('h'),
  };
  const controller = new AnnouncementVersionsController(svc as never);
  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['admin'],
    authorizedRoleRows: [{ role: 'admin', organization_id: 'o1' }],
  } as never;
  const actor = {
    id: 'u1',
    tenantId: 't1',
    roles: ['admin'],
    roleRows: [{ role: 'admin', organization_id: 'o1' }],
  };

  it('forwards every route to the service with the derived actor', async () => {
    const dto = { intent_id: UUID } as never;
    await expect(controller.publish(dto, req)).resolves.toBe('p');
    await expect(controller.correct('a1', dto, req)).resolves.toBe('c');
    await expect(controller.withdraw('a1', dto, req)).resolves.toBe('w');
    await expect(controller.republish('a1', dto, req)).resolves.toBe('r');
    await expect(controller.history('a1', {} as never, req)).resolves.toBe('h');
    expect(svc.publish).toHaveBeenCalledWith(dto, actor);
    expect(svc.correct).toHaveBeenCalledWith('a1', dto, actor);
    expect(svc.history).toHaveBeenCalledWith('a1', {}, actor);
  });

  it('defaults roles and role rows to empty when absent', async () => {
    await controller.publish(
      {} as never,
      { user: { userId: 'u2', tenant_id: 't1' } } as never,
    );
    expect(svc.publish).toHaveBeenLastCalledWith(
      {},
      { id: 'u2', tenantId: 't1', roles: [], roleRows: [] },
    );
  });
});

describe('AnnouncementVersionsService.history', () => {
  const row = (n: number) => ({
    id: `v${n}`,
    tenant_id: 't1',
    organization_id: 'o1',
    announcement_id: 'a1',
    version_no: n,
    kind: 'PUBLISH',
    title: 'T',
    content: 'C',
    audience_ref: 'parents',
    target_class_id: null,
    effective_at: new Date(),
    expires_at: null,
    author_id: 'u1',
    intent_id: 'i',
    content_digest: 'd',
    audience_estimate: null,
    audience_committed: 0,
    audience_excluded: 0,
    materialization_complete: false,
    created_at: new Date(),
  });

  it('pages newest-first, scopes to the actor schools and returns a cursor', async () => {
    const findMany = jest.fn().mockResolvedValue([row(5), row(4), row(3)]);
    const service = new AnnouncementVersionsService({
      announcement_versions: { findMany },
    } as never);
    const out = await service.history(
      'a1',
      { limit: 2, before_version: 6 } as never,
      {
        id: 'u',
        tenantId: 't1',
        roles: ['admin'],
        roleRows: [{ role: 'admin', organization_id: 'o1' }],
      } as never,
    );
    expect(out.data).toHaveLength(2);
    expect(out.next_before_version).toBe(4);
    const args = findMany.mock.calls[0][0];
    expect(args.take).toBe(3);
    expect(args.where).toMatchObject({
      tenant_id: 't1',
      announcement_id: 'a1',
      version_no: { lt: 6 },
    });
    expect(args.where.organization_id).toEqual({ in: ['o1'] });
  });

  it('returns no cursor on the last page and no schools for an actor without rows', async () => {
    const findMany = jest.fn().mockResolvedValue([row(1)]);
    const service = new AnnouncementVersionsService({
      announcement_versions: { findMany },
    } as never);
    const out = await service.history(
      'a1',
      {} as never,
      { id: 'u', tenantId: 't1', roles: [], roleRows: [] } as never,
    );
    expect(out.next_before_version).toBeNull();
    expect(findMany.mock.calls[0][0].take).toBe(26);
    expect(findMany.mock.calls[0][0].where.organization_id).toEqual({ in: [] });
  });
});
