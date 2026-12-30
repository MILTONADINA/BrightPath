import { DomainException } from '../../common/errors/domain.exception';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { LmsVideoParticipationController } from './lms-video-participation.controller';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { LmsVideoCapabilityGuard } from '../../integrations/lms-video-provider.helper';

describe('LmsVideoParticipationController', () => {
  const participation = { list: jest.fn() };
  const ctrl = new LmsVideoParticipationController(participation as never);

  it('is mounted at lms/lessons behind the JWT and video-capability guards', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, LmsVideoParticipationController),
    ).toBe('lms/lessons');
    expect(
      Reflect.getMetadata(GUARDS_METADATA, LmsVideoParticipationController),
    ).toEqual([SupabaseGuard, LmsVideoCapabilityGuard]);
  });

  it('answers the uniform 404 when no admitted actor is attached', () => {
    expect(() => ctrl.list('l1', {} as never, {} as never)).toThrow(
      DomainException,
    );
    expect(participation.list).not.toHaveBeenCalled();
  });

  it('lists with the guard-derived actor, never a client scope', async () => {
    const actor = { tenantId: 't', organizationId: 'o' };
    participation.list.mockResolvedValue({ items: [] });
    await expect(
      ctrl.list('l1', { limit: 5 } as never, { lmsVideoActor: actor } as never),
    ).resolves.toEqual({ items: [] });
    expect(participation.list).toHaveBeenCalledWith(actor, 'l1', { limit: 5 });
  });
});
