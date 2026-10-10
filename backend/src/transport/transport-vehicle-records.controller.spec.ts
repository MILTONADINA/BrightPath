import { Test, TestingModule } from '@nestjs/testing';
import { TransportVehicleRecordsController } from './transport-vehicle-records.controller';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TransportVehicleRecordsController', () => {
  let controller: TransportVehicleRecordsController;
  const service = { getVehicleRecords: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportVehicleRecordsController],
      providers: [{ provide: TransportService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TransportVehicleRecordsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('reports the records status of one vehicle for the caller tenant and actor', () => {
    service.getVehicleRecords.mockReturnValue({ status: 'records_incomplete' });
    const req = {
      user: { tenant_id: 'tenant-1', sub: 'user-1' },
    } as unknown as AuthenticatedRequest;
    expect(controller.records('veh-1', req)).toEqual({
      status: 'records_incomplete',
    });
    expect(service.getVehicleRecords).toHaveBeenCalledWith(
      'veh-1',
      'tenant-1',
      'user-1',
    );
  });

  it('uses an empty tenant when the session carries none (the lookup then 404s)', () => {
    const req = { user: { sub: 'user-1' } } as unknown as AuthenticatedRequest;
    controller.records('veh-1', req);
    expect(service.getVehicleRecords).toHaveBeenCalledWith(
      'veh-1',
      '',
      'user-1',
    );
  });
});
