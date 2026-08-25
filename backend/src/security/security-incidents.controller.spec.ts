import { Test, TestingModule } from '@nestjs/testing';
import { SecurityIncidentsController } from './security-incidents.controller';
import { SecurityIncidentsWriteService } from './security-incidents-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SecurityIncidentsController', () => {
  let controller: SecurityIncidentsController;
  const service = { update: jest.fn().mockResolvedValue({ id: 'inc-1' }) };
  const req = {
    user: { sub: 'caller-1' },
    organizationScope: { tenantWide: false, organizationIds: ['school-A'] },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityIncidentsController],
      providers: [
        { provide: SecurityIncidentsWriteService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SecurityIncidentsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('update delegates with caller + id + dto', async () => {
    const dto = { status: 'resolved' };
    const r = await controller.update('inc-1', dto, req);
    expect(r).toEqual({ id: 'inc-1' });
    expect(service.update).toHaveBeenCalledWith(
      'caller-1',
      'inc-1',
      dto,
      req.organizationScope,
    );
  });
});
