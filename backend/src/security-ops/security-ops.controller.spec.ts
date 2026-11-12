import { Test, TestingModule } from '@nestjs/testing';
import { SecurityOpsController } from './security-ops.controller';
import { SecurityRoundsService } from './security-rounds.service';
import { SecurityIncidentsService } from './security-incidents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SecurityOperationsCapabilityGuard } from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';

describe('SecurityOpsController', () => {
  let controller: SecurityOpsController;
  const rounds = {
    today: jest.fn().mockResolvedValue({
      data: [{ id: 'today-W012' }],
      meta: { total: 201, limit: 200, hasMore: true },
    }),
    list: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    create: jest.fn().mockResolvedValue({ id: 'r1' }),
  };
  const incidents = {
    list: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    create: jest.fn().mockResolvedValue({ id: 'i1' }),
  };
  const actor = { userId: 'user-1', tenantId: 't-1', schoolId: 'school-A' };
  const actors = { resolve: jest.fn().mockResolvedValue(actor) };
  const incidentRecords = { record: jest.fn().mockResolvedValue({ id: 'i1' }) };
  const req = {
    user: { sub: 'user-1' },
    organizationScope: { tenantWide: false, organizationIds: ['school-A'] },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityOpsController],
      providers: [
        { provide: SecurityRoundsService, useValue: rounds },
        { provide: SecurityIncidentsService, useValue: incidents },
        { provide: SecurityActorService, useValue: actors },
        { provide: SecurityIncidentEvidenceService, useValue: incidentRecords },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SecurityOperationsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SecurityOpsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('roundsToday hoists the authoritative total beside the preview', async () => {
    const result = await controller.roundsToday(req);
    expect(rounds.today).toHaveBeenCalledWith('user-1', req.organizationScope);
    expect(result).toEqual({
      success: true,
      data: [{ id: 'today-W012' }],
      meta: { total: 201, limit: 200, hasMore: true },
    });
  });

  it('listRounds delegates query + caller sub', () => {
    const q = { page: 1, limit: 25 };
    controller.listRounds(q, req);
    expect(rounds.list).toHaveBeenCalledWith(
      'user-1',
      q,
      req.organizationScope,
    );
  });

  // R78: roles MUST reach the service — they are what confines a plain officer
  // to their own round on an idempotent replay.
  it('createRound forwards body + caller sub + caller roles', () => {
    const body = { checkpoint: 'Main Gate' };
    controller.createRound(body as any, { ...req, userRoles: ['security'] });
    expect(rounds.create).toHaveBeenCalledWith(
      body,
      'user-1',
      ['security'],
      req.organizationScope,
    );
  });

  it('createRound forwards undefined roles when RolesGuard attached none', () => {
    const body = { checkpoint: 'Main Gate' };
    controller.createRound(body as any, req);
    expect(rounds.create).toHaveBeenCalledWith(
      body,
      'user-1',
      undefined,
      req.organizationScope,
    );
  });

  it('listIncidents delegates query + caller sub', () => {
    const q = { page: 1, limit: 25 };
    controller.listIncidents(q, req);
    expect(incidents.list).toHaveBeenCalledWith(
      'user-1',
      q,
      req.organizationScope,
    );
  });

  it('createIncident records a restricted allegation for the resolved actor (FR-004)', async () => {
    const body = {
      incident_type: 'theft',
      severity: 'high',
      title: 'Stolen laptop',
      description: 'desc',
      location: 'Lab',
    };
    await controller.createIncident(body as any, req);
    expect(actors.resolve).toHaveBeenCalledWith(req.user);
    expect(incidentRecords.record).toHaveBeenCalledWith(actor, body);
    expect(incidents.create).not.toHaveBeenCalled();
  });
});
