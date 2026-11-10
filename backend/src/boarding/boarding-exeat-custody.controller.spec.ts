import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { BoardingExeatCustodyController } from './boarding-exeat-custody.controller';
import { BoardingExeatService } from './boarding-exeat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('BoardingExeatCustodyController', () => {
  let controller: BoardingExeatCustodyController;
  const scope = { tenantWide: false, organizationIds: ['school-a'] };
  const exeat = { recordDeparture: jest.fn() };
  const req = {
    user: { tenant_id: 'tenant-1', sub: 'user-1' },
    organizationScope: scope,
  } as unknown as Request;
  const body = {
    intent_id: '6f1f8c9e-1d2a-4b3c-8d4e-5f6a7b8c9d0e',
    leave_id: '3b2c1d0e-9f8a-4b7c-8d6e-5f4a3b2c1d0e',
    departed_at: '2026-03-25T08:05:00Z',
    recipient_name: 'Mary Adina',
    recipient_relationship: 'mother',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingExeatCustodyController],
      providers: [{ provide: BoardingExeatService, useValue: exeat }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BoardingExeatCustodyController);
  });

  afterEach(() => jest.clearAllMocks());

  it('BP-BOARDING-DEPART-AC-001: POST /boarding/departures passes the body leave_id, tenant, actor, payload and scope to the service', () => {
    controller.recordDeparture(body, req);
    expect(exeat.recordDeparture).toHaveBeenCalledWith(
      body.leave_id,
      'tenant-1',
      'user-1',
      body,
      scope,
    );
  });

  it('BP-BOARDING-DEPART-AC-001: departure is a house-staff transition; a parent cannot record it', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      controller.recordDeparture,
    ) as string[];
    expect(roles).toContain(UserRole.MATRON);
    expect(roles).toContain(UserRole.TEACHER);
    expect(roles).not.toContain(UserRole.PARENT);
  });
});
