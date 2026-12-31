import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  ACTOR,
  FOREIGN,
  FOREIGN_SCHOOL,
  FOREIGN_TENANT,
  LOCAL,
  MISSING,
  SIBLING,
  authenticate,
  refusal,
  table,
} from '../../auth/school-existence-opacity.spec-helper';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { AssetJourneyAdmissionGuard } from './asj-admission.guard';
import { AssetJourneyAcquisitionController } from './asj-acquisition.controller';
import { AssetJourneyAcquisitionService } from './asj-acquisition.service';
import { AssetJourneyAdvisoriesService } from './asj-advisories.service';
import { AssetJourneyClassActivationService } from './asj-class-activation.service';
import { AssetJourneyCustodyReportService } from './asj-reports-custody.service';
import { AssetJourneyReportsController } from './asj-reports.controller';
import { AssetJourneyReportsService } from './asj-reports.service';
import { AssetJourneyScanIntentsService } from './asj-scan-intents.service';
import { AssetJourneyCustodyController } from './asj-custody.controller';
import { AssetJourneyHandoverService } from './asj-handover.service';
import { AssetJourneyTransitionsService } from './asj-transitions.service';
import { AssetJourneyMaintenanceController } from './asj-maintenance.controller';
import { AssetJourneyMaintenanceService } from './asj-maintenance.service';
import {
  ASSET,
  OTHER_SCHOOL,
  SCHOOL,
  TENANT,
  makeFakePrisma,
  writesTo,
  type FakePrisma,
} from './asj-test-fixtures.spec-helper';

// No journey capability has a grant source yet; the test supplies one, so that
// the handlers behind it are reached.
jest.mock('../../common/capabilities/asset-stock-journeys.capabilities', () => {
  const actual = jest.requireActual(
    '../../common/capabilities/asset-stock-journeys.capabilities',
  );
  return {
    ...actual,
    ASSET_JOURNEY_CAPABILITY_GRANTS: Object.fromEntries(
      actual.ASSET_JOURNEY_CAPABILITIES.map((name: string) => [
        name,
        ['admin'],
      ]),
    ),
  };
});

/**
 * INV-TENANCY-100 over the real journey routes: controllers, validation,
 * services, scope resolution and the person WHERE are real; release admission,
 * authentication and the capability grant are test doubles and persistence is
 * in memory. A tenant-A actor names a tenant-B person: the answer is the
 * unknown-id answer and nothing is written.
 */
const FAULT = 'b0000000-0000-4000-8000-000000000020';
const INTENT = '60000000-0000-4000-8000-000000000020';

function world(): FakePrisma {
  const db = makeFakePrisma();
  const people = table([
    { id: LOCAL, tenant_id: TENANT, organization_id: SCHOOL },
    { id: SIBLING, tenant_id: TENANT, organization_id: OTHER_SCHOOL },
    { id: FOREIGN, tenant_id: FOREIGN_TENANT, organization_id: SCHOOL },
  ]);
  db.profiles.findFirst.mockImplementation(people.findFirst);
  db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
  db.user_roles.findMany.mockResolvedValue([
    { role: 'admin', organization_id: null },
  ]);
  db.assets.findFirst.mockResolvedValue({
    custody_version: 1,
    status: 'available',
    assigned_to: null,
    asset_category_id: 'category',
  });
  // A reassignment needs an acknowledged assignment; the intent replay lookup
  // (no state in its WHERE) finds nothing.
  db.asset_reservations.findFirst.mockImplementation(
    ({ where }: { where: { state?: unknown } }) =>
      Promise.resolve(
        where.state ? { id: 'reservation', state: 'ACKNOWLEDGED' } : null,
      ),
  );
  db.maintenance_faults.findFirst.mockResolvedValue({
    id: FAULT,
    asset_id: ASSET,
  });
  db.asset_class_activation_inputs.findFirst.mockResolvedValue({
    device_network: 'wifi',
    part_lead_time_days: 1,
    maintenance_lead_time_days: 1,
    power_environment: 'grid',
    scanner_available: true,
    local_unit: 'each',
    local_currency: 'KES',
    procurement_accounting_ref: 'PA-1',
    specialist_safety_ref: 'SS-1',
  });
  return db;
}

describe('INV-TENANCY-100 journey routes look up a named person in the tenant', () => {
  let app: INestApplication;
  let db: FakePrisma;

  beforeEach(async () => {
    db = world();
    const module = await Test.createTestingModule({
      controllers: [
        AssetJourneyCustodyController,
        AssetJourneyMaintenanceController,
      ],
      providers: [
        AssetJourneyHandoverService,
        AssetJourneyTransitionsService,
        AssetJourneyMaintenanceService,
        { provide: PrismaService, useValue: db },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .overrideGuard(AssetJourneyAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterEach(async () => app.close());

  const common = { organizationId: SCHOOL, intent_id: INTENT };
  const post = (path: string, body: object) =>
    request(app.getHttpServer())
      .post(path)
      .send({ ...common, ...body });

  const routes = {
    'asset reservation (recipientId)': (person: string) =>
      post(`/assets/${ASSET}/reservations`, {
        recipientId: person,
        baseCustodyVersion: 1,
      }),
    'assignment transition (toHolderId)': (person: string) =>
      post(`/assets/${ASSET}/assignment-transitions`, {
        kind: 'REASSIGN',
        baseCustodyVersion: 1,
        reason: 'new holder',
        toHolderId: person,
      }),
    'maintenance work order (performerId)': (person: string) =>
      post('/maintenance/work-orders', {
        faultId: FAULT,
        performerId: person,
        parts: [{ name: 'fuse', quantity: '1', unit: 'each' }],
        costAmount: '10.00',
        costCurrency: 'KES',
        evidenceRef: 'WO-1',
      }),
  };
  const writes = () =>
    writesTo(db, 'asset_reservations') +
    writesTo(db, 'asset_assignment_transitions') +
    writesTo(db, 'maintenance_work_orders') +
    writesTo(db, 'assets') +
    writesTo(db, 'audit_logs');

  describe.each(Object.entries(routes))('%s', (_name, send) => {
    it.each([
      ['a person of another tenant', FOREIGN],
      ['a person of another school', SIBLING],
    ])('refuses %s like an unknown id', async (_label, person) => {
      const named = await send(person);
      expect(named.status).toBe(404);
      expect(refusal(named)).toEqual(refusal(await send(MISSING)));
      expect(writes()).toBe(0);
    });

    it('admits a person of the school', async () => {
      expect((await send(LOCAL)).status).toBe(201);
      expect(writes()).toBeGreaterThan(0);
    });
  });
});

describe('INV-TENANCY-100 journey routes that create rows look up the body school', () => {
  const GROUP = 'a0000000-0000-4000-8000-000000000004';
  let app: INestApplication;
  let db: FakePrisma;

  beforeEach(async () => {
    db = world();
    const schools = table([
      { id: SCHOOL, tenant_id: TENANT, type: 'school' },
      { id: GROUP, tenant_id: TENANT, type: 'group' },
      { id: FOREIGN_SCHOOL, tenant_id: FOREIGN_TENANT, type: 'school' },
    ]);
    db.organizations.findFirst.mockImplementation(schools.findFirst);
    db.asset_categories.findFirst.mockResolvedValue({ id: FAULT });
    // No earlier version and no replayed intent.
    db.asset_class_activation_inputs.findFirst.mockResolvedValue(null);
    const module = await Test.createTestingModule({
      controllers: [
        AssetJourneyAcquisitionController,
        AssetJourneyReportsController,
      ],
      providers: [
        AssetJourneyClassActivationService,
        AssetJourneyScanIntentsService,
        { provide: AssetJourneyAcquisitionService, useValue: {} },
        { provide: AssetJourneyAdvisoriesService, useValue: {} },
        { provide: AssetJourneyReportsService, useValue: {} },
        { provide: AssetJourneyCustodyReportService, useValue: {} },
        { provide: PrismaService, useValue: db },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .overrideGuard(AssetJourneyAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterEach(async () => app.close());

  const routes = {
    'class activation (organizationId)': (organizationId: string) =>
      request(app.getHttpServer()).post('/assets/class-activations').send({
        organizationId,
        intent_id: INTENT,
        assetCategoryId: FAULT,
        deviceNetwork: 'wifi',
        partLeadTimeDays: 1,
        maintenanceLeadTimeDays: 1,
        powerEnvironment: 'grid',
        scannerAvailable: true,
        localUnit: 'each',
        localCurrency: 'KES',
        procurementAccountingRef: 'PA-1',
        specialistSafetyRef: 'SS-1',
      }),
    'scan intents (organizationId)': (organizationId: string) =>
      request(app.getHttpServer())
        .post('/assets/scan-intents')
        .send({
          organizationId,
          items: [
            {
              schemaVersion: 1,
              principalId: ACTOR,
              deviceId: 'device-1',
              deviceSequence: 1,
              identityHint: 'TAG-1',
              baseVersion: 1,
              quantity: '1',
              unit: 'each',
              capturedAt: '2026-12-01T08:00:00.000Z',
            },
          ],
        }),
  };
  const writes = () =>
    writesTo(db, 'asset_class_activation_inputs') +
    writesTo(db, 'asset_scan_intents') +
    writesTo(db, 'asset_scan_results') +
    writesTo(db, 'audit_logs');

  describe.each(Object.entries(routes))('%s', (_name, send) => {
    beforeEach(() => {
      db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    });

    it.each([
      ['a school of another tenant', FOREIGN_SCHOOL],
      ['the group root', GROUP],
    ])('refuses %s like an unknown id', async (_label, school) => {
      const named = await send(school);
      expect(named.status).toBe(404);
      expect(refusal(named)).toEqual(refusal(await send(MISSING)));
      expect(writes()).toBe(0);
    });

    it('admits a school of the tenant', async () => {
      expect((await send(SCHOOL)).status).toBe(201);
      expect(writes()).toBeGreaterThan(0);
    });
  });
});
