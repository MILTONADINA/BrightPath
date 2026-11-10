import { TrackMaterialProgressDto } from './dto/material-progress.dto';
import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { MaterialProgressController } from './material-progress.controller';
import { MaterialProgressService } from './material-progress.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { UnauthorizedException } from '@nestjs/common';

describe('MaterialProgressController', () => {
  let controller: MaterialProgressController;
  const service = { track: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MaterialProgressController],
      providers: [{ provide: MaterialProgressService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MaterialProgressController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates track with the dto and JWT subject', async () => {
    service.track.mockResolvedValue({ id: 'mp1' });
    const req: any = { user: { sub: 'u1', tenant_id: 't1' } };
    const dto = { progress: 75 };

    const result = await controller.track('m1', dto as any, req);

    expect(service.track).toHaveBeenCalledWith('m1', dto, 'u1');
    expect(result).toEqual({ id: 'mp1' });
  });

  it('rejects with 401 and never calls the service when JWT user absent', async () => {
    await expect(async () =>
      controller.track(
        'm1',
        Object.assign(new TrackMaterialProgressDto(), { progress: 10 }),
        authenticatedRequestFixture({}),
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(service.track).not.toHaveBeenCalled();
  });
});
