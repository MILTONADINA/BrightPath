import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  AlsoAdmitRecruitmentCapability,
  RECRUITMENT_ALTERNATE_CAPABILITY_KEY,
  RecruitmentReadCapabilityGuard,
} from './recruitment-read-capability.guard';
import { RECRUITMENT_CAPABILITY_KEY } from './recruitment-capability.guard';
import { recruitmentActorOf } from './recruitment-actor.helper';

jest.mock('./recruitment-actor.helper', () => ({
  recruitmentActorOf: jest.fn(),
}));

describe('RecruitmentReadCapabilityGuard', () => {
  const actor = { tenantId: 't', actorId: 'a' };
  const request = { user: { sub: 'a' } };
  const ctx: any = {
    getHandler: () => 'handler',
    getClass: () => 'class',
    switchToHttp: () => ({ getRequest: () => request }),
  };
  const reflector = { getAllAndOverride: jest.fn() };
  const grants = { capabilitiesOf: jest.fn() };
  const guard = new RecruitmentReadCapabilityGuard(
    reflector as unknown as Reflector,
    grants as never,
  );
  const meta = (primary: string | undefined, alternate?: string) =>
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === RECRUITMENT_CAPABILITY_KEY ? primary : alternate,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    (recruitmentActorOf as jest.Mock).mockReturnValue(actor);
  });

  it('decorator records the alternative capability on the handler', () => {
    class C {
      @AlsoAdmitRecruitmentCapability('recruitment.requisition.publish' as any)
      h() {}
    }
    expect(
      Reflect.getMetadata(RECRUITMENT_ALTERNATE_CAPABILITY_KEY, C.prototype.h),
    ).toBe('recruitment.requisition.publish');
  });

  it('refuses a route that declares no capability, without consulting grants', async () => {
    meta(undefined);
    await expect(guard.canActivate(ctx)).rejects.toThrow(
      'Recruitment capability is required',
    );
    expect(grants.capabilitiesOf).not.toHaveBeenCalled();
  });

  it('admits the primary capability and resolves grants for the request actor', async () => {
    meta('recruitment.application.review', 'recruitment.requisition.publish');
    grants.capabilitiesOf.mockResolvedValue(['recruitment.application.review']);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(recruitmentActorOf).toHaveBeenCalledWith(request);
    expect(grants.capabilitiesOf).toHaveBeenCalledWith(actor);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      RECRUITMENT_CAPABILITY_KEY,
      ['handler', 'class'],
    );
  });

  it('admits the declared alternative capability', async () => {
    meta('recruitment.application.review', 'recruitment.requisition.publish');
    grants.capabilitiesOf.mockResolvedValue([
      'recruitment.requisition.publish',
    ]);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('refuses an actor holding neither, or only an unrelated capability', async () => {
    meta('recruitment.application.review', 'recruitment.requisition.publish');
    grants.capabilitiesOf.mockResolvedValue(['recruitment.offer.approve']);
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    grants.capabilitiesOf.mockResolvedValue([]);
    await expect(guard.canActivate(ctx)).rejects.toThrow(
      'Recruitment capability is not granted',
    );
  });

  it('with no alternative declared, only the primary admits', async () => {
    meta('recruitment.application.review', undefined);
    grants.capabilitiesOf.mockResolvedValue([
      'recruitment.requisition.publish',
    ]);
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
