import { Test, TestingModule } from '@nestjs/testing';
import { SecurityVisitorsController } from './security-visitors.controller';
import { SecurityVisitorsWriteService } from './security-visitors-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SecurityVisitorsController', () => {
  let controller: SecurityVisitorsController;
  const service = {
    checkIn: jest.fn().mockResolvedValue({ id: 'v-1' }),
    checkOut: jest.fn().mockResolvedValue({ id: 'v-1' }),
  };
  const req = { user: { sub: 'caller-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityVisitorsController],
      providers: [{ provide: SecurityVisitorsWriteService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SecurityVisitorsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('checkIn delegates with caller + dto', async () => {
    const dto = { visitor_name: 'Jane', purpose: 'meeting' };
    const r = await controller.checkIn(req, dto);
    expect(r).toEqual({ id: 'v-1' });
    expect(service.checkIn).toHaveBeenCalledWith('caller-1', dto);
  });

  it('checkOut delegates with caller + visitorLogId', async () => {
    await controller.checkOut(req, 'v-1');
    expect(service.checkOut).toHaveBeenCalledWith('caller-1', 'v-1');
  });
});
