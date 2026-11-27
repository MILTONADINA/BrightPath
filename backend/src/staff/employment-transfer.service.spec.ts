import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmploymentTransferService } from './employment-transfer.service';
import { EmploymentTransferRecordDto } from './dto/employment-transfer.dto';
import { EMPLOYMENT_TRANSFER_EFFECT } from './employment-transfer.rules';
import { EMPLOYMENT_TRANSITION_TYPES } from './employment-transition.rules';
import { assertLegacyStaffPatchAllowed } from './staff-legacy-patch-guard.helper';
import { buildStaffUpdateData } from './staff-update.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  type ActiveReleaseProfile,
  bindStaffV1ProfileSource,
  STAFF_ACCOUNT_CORE_FIELDS,
  STAFF_ACCOUNT_DATA_CLASS,
} from './staff-v1-data-class.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SOURCE = '22222222-2222-4222-8222-222222222222';
const DESTINATION = '22222222-0000-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '77777777-7777-4777-8777-777777777777';
const SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SOURCE],
};

interface World {
  roles?: Array<{ role: string; organization_id: string | null }>;
  policies?: string[];
  prior?: unknown;
  replay?: unknown;
  destinationExists?: boolean;
}

function build(world: World = {}) {
  const policies = world.policies ?? [SOURCE, DESTINATION];
  const tx = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: STAFF, organization_id: SOURCE }),
    },
    organizations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          world.destinationExists === false ? null : { id: DESTINATION },
        ),
    },
    user_roles: {
      findMany: jest.fn().mockResolvedValue(
        world.roles ?? [
          { role: 'admin', organization_id: SOURCE },
          { role: 'admin', organization_id: DESTINATION },
        ],
      ),
    },
    employment_policy_versions: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          policies.includes(where.organization_id)
            ? { id: `policy-${where.organization_id}` }
            : null,
        ),
      ),
    },
    employment_transfers: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          where.intent_id ? (world.replay ?? null) : (world.prior ?? null),
        ),
      ),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'transfer-1', ...data }),
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentTransferService(prisma), tx };
}

function dto(over: Record<string, unknown> = {}) {
  return Object.assign(new EmploymentTransferRecordDto(), {
    intent_id: INTENT,
    destination_organization_id: DESTINATION,
    jurisdiction: 'KE',
    effective_date: '2027-01-06',
    effective_terms_ref: 'terms-2027-01',
    consent_ref: 'consent-1',
    consent_verified: true,
    ...over,
  });
}

async function missingGatesOf(promise: Promise<unknown>): Promise<string[]> {
  try {
    await promise;
  } catch (error: any) {
    return error.getResponse().details.missing_gates;
  }
  throw new Error('expected the transfer to be refused');
}

describe('FR-018 a transfer is recorded under current source and destination authority', () => {
  it('records the transfer with terms, consent, both policies and prior history, writing no staff row', async () => {
    const { service, tx } = build({ prior: { id: 'transfer-0' } });
    const result = await service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
    expect(result.effect).toEqual(EMPLOYMENT_TRANSFER_EFFECT);
    expect(tx.employment_transfers.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SOURCE,
      destination_organization_id: DESTINATION,
      effective_terms_ref: 'terms-2027-01',
      consent_verified: true,
      source_policy_version_id: `policy-${SOURCE}`,
      destination_policy_version_id: `policy-${DESTINATION}`,
      prior_transfer_id: 'transfer-0',
      recorded_by: ACTOR,
    });
    // The transaction has no staff update or payroll surface: none is called.
    expect(Object.keys(tx.staff)).toEqual(['findFirst']);
  });

  it('refuses without current authority in the destination school (re-read at effect time)', async () => {
    const { service, tx } = build({
      roles: [{ role: 'admin', organization_id: SOURCE }],
    });
    expect(
      await missingGatesOf(service.record(STAFF, TENANT, SCOPE, dto(), ACTOR)),
    ).toEqual(['destination_authority_current']);
    expect(tx.employment_transfers.create).not.toHaveBeenCalled();
  });

  it('refuses without verified consent or a legal-requirement reference', async () => {
    const unverified = build();
    expect(
      await missingGatesOf(
        unverified.service.record(
          STAFF,
          TENANT,
          SCOPE,
          dto({ consent_verified: false }),
          ACTOR,
        ),
      ),
    ).toEqual(['consent_or_legal_requirement']);
    const legal = build();
    await legal.service.record(
      STAFF,
      TENANT,
      SCOPE,
      dto({
        consent_ref: undefined,
        consent_verified: undefined,
        legal_requirement_ref: 'statute-ref-1',
      }),
      ACTOR,
    );
    expect(legal.tx.employment_transfers.create).toHaveBeenCalledTimes(1);
  });

  it('stays disabled without a published transfer policy in both schools (FR-022)', async () => {
    const { service } = build({ policies: [], roles: [] });
    expect(
      await missingGatesOf(service.record(STAFF, TENANT, SCOPE, dto(), ACTOR)),
    ).toEqual([
      'source_authority_current',
      'destination_authority_current',
      'source_transfer_policy_published',
      'destination_transfer_policy_published',
    ]);
  });

  it('refuses a transfer to the same school and an unknown destination', async () => {
    await expect(
      build().service.record(
        STAFF,
        TENANT,
        SCOPE,
        dto({ destination_organization_id: SOURCE }),
        ACTOR,
      ),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION.FIELD_INVALID' } });
    await expect(
      build({ destinationExists: false }).service.record(
        STAFF,
        TENANT,
        SCOPE,
        dto(),
        ACTOR,
      ),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.RECORD.NOT_FOUND' },
    });
  });

  it('replays the same intent and refuses reuse for a different destination', async () => {
    const stored = {
      id: 'transfer-1',
      staff_id: STAFF,
      destination_organization_id: DESTINATION,
      effective_date: new Date('2027-01-06T00:00:00.000Z'),
    };
    const same = build({ replay: stored });
    await expect(
      same.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).resolves.toMatchObject({
      transfer: stored,
    });
    expect(same.tx.employment_transfers.create).not.toHaveBeenCalled();
    await expect(
      build({
        replay: { ...stored, destination_organization_id: 'elsewhere' },
      }).service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.INTENT.CONFLICT' },
    });
  });

  it('keeps transfer out of the exit transition types', () => {
    expect(EMPLOYMENT_TRANSITION_TYPES as readonly string[]).not.toContain(
      'transfer',
    );
  });
});

describe('US-16.5 changing department or school identifiers cannot transfer terms or compensation', () => {
  // Feature 17 FR-017: the V1 floor rejects a department PATCH outright
  // (FR-017 specs). These cases prove the legacy department-label path under
  // a signed profile whose staff_account row admits the department field.
  beforeEach(() =>
    bindStaffV1ProfileSource(
      () =>
        ({
          signed: true,
          dataClasses: [
            {
              data_class: STAFF_ACCOUNT_DATA_CLASS,
              admitted_fields: [...STAFF_ACCOUNT_CORE_FIELDS, 'department'],
            },
          ],
        }) as ActiveReleaseProfile,
    ),
  );
  afterEach(() => bindStaffV1ProfileSource(null));

  it('the legacy PATCH refuses employment status and termination fields', () => {
    for (const body of [
      { employment_status: 'on_leave' },
      { termination_date: '2026-12-31' },
      { termination_reason: 'transfer' },
    ]) {
      expect(() => assertLegacyStaffPatchAllowed(body)).toThrow(
        expect.objectContaining({ code: 'EMPLOYMENT.LEGACY_FIELD.CLOSED' }),
      );
    }
    expect(() =>
      assertLegacyStaffPatchAllowed({ department: 'Science' }),
    ).not.toThrow();
  });

  it('a department change writes only the department label, never terms or pay', () => {
    const data = buildStaffUpdateData({ department: 'Science' }) as Record<
      string,
      unknown
    >;
    expect(Object.keys(data).sort()).toEqual(['department', 'updated_at']);
  });

  it('the legacy update body cannot name an organization (school) move', async () => {
    const { UpdateStaffDto } = await import('./dto/update-staff.dto');
    const body = plainToInstance(UpdateStaffDto, {
      organization_id: DESTINATION,
      department: 'Science',
    });
    const errors = await validate(body, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    // Refused twice: not a whitelisted property, and (FR-017) outside every
    // staff_account data-class field; department alone stays admitted here.
    expect(errors.map((e) => e.property)).toEqual([
      'organization_id',
      '__staffV1DataClass',
    ]);
    expect(JSON.stringify(errors[1].constraints)).toContain('organization_id');
    expect(JSON.stringify(errors[1].constraints)).not.toContain('department');
  });

  it('the transfer body carries a terms reference only, never salary or grade', async () => {
    const body = plainToInstance(EmploymentTransferRecordDto, {
      ...dto(),
      salary: '90000.00',
      grade: 'T5',
    });
    const errors = await validate(body, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual(['grade', 'salary']);
  });
});
