import { LmsMaterialPublicationController } from './lms-material-publication.controller';
import { LMS_MATERIAL_PUBLICATION_THROTTLE } from './lms-rate-limits';

/**
 * Feature 66 API Requirements: rate limits per principal on create and
 * publish. Each publication transition carries a per-route override of the
 * shared `long` throttler tier; AppThrottlerGuard keys the bucket on the
 * verified JWT subject, never a client header.
 */
describe('LmsMaterialPublicationController rate limits (feature 66)', () => {
  const proto = LmsMaterialPublicationController.prototype;

  it.each([
    ['review', proto.review],
    ['publish', proto.publish],
    ['withdraw', proto.withdraw],
  ])('%s carries the per-principal throttle override', (_name, handler) => {
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(
      LMS_MATERIAL_PUBLICATION_THROTTLE.long.limit,
    );
    expect(Reflect.getMetadata('THROTTLER:TTLlong', handler)).toBe(
      LMS_MATERIAL_PUBLICATION_THROTTLE.long.ttl,
    );
  });

  it('delegates each transition to the publication service with the JWT actor', async () => {
    const transition = jest.fn().mockResolvedValue({ outcome: 'ok' });
    const controller = new LmsMaterialPublicationController({
      transition,
    } as never);
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'teacher', organization_id: 'o1' }],
    } as never;
    const dto = { base_version: 1 } as never;
    await controller.publish('m1', dto, req);
    expect(transition).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      'm1',
      'publish',
      dto,
    );
  });
});
