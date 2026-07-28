import { Test, TestingModule } from '@nestjs/testing';
import { SecurityOpsController } from './security-ops.controller';
import { SecurityRoundsService } from './security-rounds.service';
import { SecurityIncidentsService } from './security-incidents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SecurityOpsController', () => {
  let controller: SecurityOpsController;
  const rounds = {
    today: jest.fn().mockResolvedValue([]),
    list: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    create: jest.fn().mockResolvedValue({ id: 'r1' }),
  };
  const incidents = {
    list: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    create: jest.fn().mockResolvedValue({ id: 'i1' }),
  };
  const req = { user: { sub: 'user-1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityOpsController],
      providers: [
        { provide: SecurityRoundsService, useValue: rounds },
        { provide: SecurityIncidentsService, useValue: incidents },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SecurityOpsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('roundsToday delegates with the caller sub', () => {
    controller.roundsToday(req);
    expect(rounds.today).toHaveBeenCalledWith('user-1');
  });

  it('listRounds delegates query + caller sub', () => {
    const q = { page: 1, limit: 25 };
    controller.listRounds(q, req);
    expect(rounds.list).toHaveBeenCalledWith('user-1', q);
  });

  // R78: roles MUST reach the service — they are what confines a plain officer
  // to their own round on an idempotent replay.
  it('createRound forwards body + caller sub + caller roles', () => {
    const body = { checkpoint: 'Main Gate' };
    controller.createRound(body as any, { ...req, userRoles: ['security'] });
    expect(rounds.create).toHaveBeenCalledWith(body, 'user-1', ['security']);
  });

  it('createRound forwards undefined roles when RolesGuard attached none', () => {
    const body = { checkpoint: 'Main Gate' };
    controller.createRound(body as any, req);
    expect(rounds.create).toHaveBeenCalledWith(body, 'user-1', undefined);
  });

  it('listIncidents delegates query + caller sub', () => {
    const q = { page: 1, limit: 25 };
    controller.listIncidents(q, req);
    expect(incidents.list).toHaveBeenCalledWith('user-1', q);
  });

  it('createIncident delegates body + caller sub', () => {
    const body = {
      incident_type: 'theft',
      severity: 'high',
      title: 'Stolen laptop',
      description: 'desc',
      location: 'Lab',
    };
    controller.createIncident(body as any, req);
    expect(incidents.create).toHaveBeenCalledWith(body, 'user-1');
  });
});
