import { ConflictException, NotFoundException } from '@nestjs/common';
import { getMetadataStorage } from 'class-validator';
import { ClinicalScreeningController } from './clinical-screening.controller';
import { ClinicalScreeningService } from './clinical-screening.service';
import {
  UnconfiguredScreeningConsent,
  UnconfiguredScreeningProtocols,
  type ScreeningConsentPort,
  type ScreeningProtocolPort,
} from './clinical-screening.ports';
import {
  CorrectScreeningObservationDto,
  RecordScreeningObservationDto,
} from './dto/screening-observation.dto';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-006 / US-07.6 (BP-HEALTH-SCREENING-001) behaviour spec. A consented screening
 * observation under an approved protocol version is recorded; a result is never a
 * diagnosis or an automatic exclusion; missing consent, an unapproved version and
 * an invalid unit require review; a correction appends a version and keeps the
 * earlier one. The route is release-gated (FR-009).
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const ACTOR = 'user-nurse-1';
const LEARNER = 'stu-a';
const INTENT = '99999999-9999-4999-8999-999999999999';
const INTENT_2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const PROTOCOL = 'vision-snellen';

// Widening the mock to object keeps the cast a narrowing one, not a double cast.
const asPrisma = (value: object) => value as PrismaService;

const recordDto = (over: Partial<RecordScreeningObservationDto> = {}) =>
  Object.assign(new RecordScreeningObservationDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    protocol_id: PROTOCOL,
    protocol_version: 2,
    measured_value: 6,
    measured_unit: 'lines',
    ...over,
  });

const correctDto = (over: Partial<CorrectScreeningObservationDto> = {}) =>
  Object.assign(new CorrectScreeningObservationDto(), {
    intent_id: INTENT_2,
    base_version_no: 1,
    protocol_id: PROTOCOL,
    protocol_version: 2,
    measured_value: 7,
    measured_unit: 'lines',
    ...over,
  });

type Row = Record<string, unknown>;

describe('FR-006 US-07.6 screening observation', () => {
  let rows: Row[];
  let prisma: {
    students: { findFirst: jest.Mock };
    clinical_screening_observations: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };
  let consent: { hasScreeningConsent: jest.Mock };
  let protocols: { approvedUnits: jest.Mock };
  let service: ClinicalScreeningService;

  beforeEach(() => {
    rows = [];
    prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_screening_observations: {
        findFirst: jest.fn(async ({ where, orderBy }) => {
          const found = rows.filter((r) =>
            Object.entries(where).every(([k, v]) => r[k] === v),
          );
          if (orderBy) {
            found.sort(
              (a, b) => (b.version_no as number) - (a.version_no as number),
            );
          }
          return found[0] ?? null;
        }),
        create: jest.fn(async ({ data }) => {
          const row = { id: `obs-${rows.length + 1}`, ...data };
          rows.push(row);
          return row;
        }),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    consent = {
      hasScreeningConsent: jest
        .fn()
        .mockResolvedValue({ consentReference: 'CONSENT-1' }),
    };
    protocols = {
      approvedUnits: jest.fn().mockResolvedValue(['lines']),
    };
    service = new ClinicalScreeningService(
      asPrisma(prisma),
      consent as ScreeningConsentPort,
      protocols as ScreeningProtocolPort,
    );
  });

  it('FR-006 the screening routes are release-gated, so no success path is reachable', () => {
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalScreeningController,
      ),
    ).toBe('clinical-screening-observation');
  });

  it('FR-006 the request DTO carries no diagnosis, exclusion or outcome field', () => {
    const fields = [
      ...new Set(
        getMetadataStorage()
          .getTargetValidationMetadatas(
            RecordScreeningObservationDto,
            '',
            true,
            false,
          )
          .map((m) => m.propertyName),
      ),
    ].sort();
    expect(fields).toEqual(
      [
        'intent_id',
        'learner_id',
        'measured_unit',
        'measured_value',
        'protocol_id',
        'protocol_version',
      ].sort(),
    );
  });

  it('FR-006 a learner outside the actor school answers as not found and writes nothing', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: LEARNER,
      organization_id: OTHER_SCHOOL,
    });
    await expect(
      service.record(TENANT, ACTOR, SCOPE, recordDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.clinical_screening_observations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-006 a consented observation under an approved version and unit is recorded, version 1, with no review hold', async () => {
    const result = await service.record(TENANT, ACTOR, SCOPE, recordDto());
    expect(result).toMatchObject({
      version_no: 1,
      review_state: 'recorded',
      review_reason_codes: [],
      replayed: false,
    });
    expect(rows[0]).toMatchObject({
      consent_reference: 'CONSENT-1',
      protocol_id: PROTOCOL,
      protocol_version: 2,
      measured_unit: 'lines',
    });
    expect(result).not.toHaveProperty('diagnosis');
    expect(result).not.toHaveProperty('excluded');
  });

  it('FR-006 missing consent holds the observation for review and is never a diagnosis', async () => {
    const withoutConsent = new ClinicalScreeningService(
      asPrisma(prisma),
      new UnconfiguredScreeningConsent(),
      protocols as ScreeningProtocolPort,
    );
    const result = await withoutConsent.record(
      TENANT,
      ACTOR,
      SCOPE,
      recordDto(),
    );
    expect(result.review_state).toBe('review_required');
    expect(result.review_reason_codes).toEqual(['consent_missing']);
    expect(rows[0].consent_reference).toBeNull();
    expect(result).not.toHaveProperty('diagnosis');
  });

  it('FR-006 an unapproved protocol version holds the observation for review', async () => {
    const unapproved = new ClinicalScreeningService(
      asPrisma(prisma),
      consent as ScreeningConsentPort,
      new UnconfiguredScreeningProtocols() as ScreeningProtocolPort,
    );
    const result = await unapproved.record(TENANT, ACTOR, SCOPE, recordDto());
    expect(result.review_state).toBe('review_required');
    expect(result.review_reason_codes).toEqual(['protocol_version_unapproved']);
  });

  it('FR-006 an invalid unit holds the observation for review', async () => {
    const result = await service.record(
      TENANT,
      ACTOR,
      SCOPE,
      recordDto({ measured_unit: 'kg' }),
    );
    expect(result.review_state).toBe('review_required');
    expect(result.review_reason_codes).toEqual(['unit_invalid']);
  });

  it('FR-006 a correction appends version 2 and keeps version 1 unchanged', async () => {
    await service.record(TENANT, ACTOR, SCOPE, recordDto());
    const groupId = rows[0].observation_group_id as string;
    const corrected = await service.correct(
      TENANT,
      ACTOR,
      SCOPE,
      groupId,
      correctDto(),
    );
    expect(corrected).toMatchObject({
      version_no: 2,
      review_state: 'recorded',
    });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ version_no: 1, measured_value: 6 });
    expect(
      prisma.clinical_screening_observations.update,
    ).not.toHaveBeenCalled();
    expect(
      prisma.clinical_screening_observations.delete,
    ).not.toHaveBeenCalled();
  });

  it('FR-006 a correction based on a stale version is refused and writes nothing', async () => {
    await service.record(TENANT, ACTOR, SCOPE, recordDto());
    const groupId = rows[0].observation_group_id as string;
    await expect(
      service.correct(
        TENANT,
        ACTOR,
        SCOPE,
        groupId,
        correctDto({ base_version_no: 3 }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(rows).toHaveLength(1);
  });

  it('FR-006 a replayed intent returns the original observation, and a reused intent for another value conflicts', async () => {
    await service.record(TENANT, ACTOR, SCOPE, recordDto());
    const replay = await service.record(TENANT, ACTOR, SCOPE, recordDto());
    expect(replay).toMatchObject({ version_no: 1, replayed: true });
    expect(rows).toHaveLength(1);
    await expect(
      service.record(TENANT, ACTOR, SCOPE, recordDto({ measured_value: 9 })),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-006 a concurrent correction of the same version is refused by the unique version key', async () => {
    await service.record(TENANT, ACTOR, SCOPE, recordDto());
    const groupId = rows[0].observation_group_id as string;
    prisma.clinical_screening_observations.create.mockRejectedValueOnce(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );
    await expect(
      service.correct(TENANT, ACTOR, SCOPE, groupId, correctDto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('BP-HEALTH-SCREENING-001 holds a screening observation for review when consent is missing', async () => {
    const withoutConsent = new ClinicalScreeningService(
      asPrisma(prisma),
      new UnconfiguredScreeningConsent(),
      protocols as ScreeningProtocolPort,
    );
    const result = await withoutConsent.record(
      TENANT,
      ACTOR,
      SCOPE,
      recordDto(),
    );
    expect(result.review_state).toBe('review_required');
    expect(result.review_reason_codes).toEqual(['consent_missing']);
    expect(rows[0].consent_reference).toBeNull();
    expect(result).not.toHaveProperty('diagnosis');
  });

  it('BP-HEALTH-SCREENING-001 FR-006: a consented observation under an approved protocol is recorded, missing consent / bad unit / unknown version hold for review, and corrections keep every version', async () => {
    // consented + approved version + approved unit -> recorded, not a diagnosis
    const ok = await service.record(TENANT, ACTOR, SCOPE, recordDto());
    expect(ok).toMatchObject({
      version_no: 1,
      review_state: 'recorded',
    });
    expect(ok).not.toHaveProperty('diagnosis');
    expect(ok).not.toHaveProperty('excluded');
    expect(rows[0]).toMatchObject({
      tenant_id: TENANT,
      protocol_id: PROTOCOL,
      protocol_version: 2,
      measured_unit: 'lines',
      consent_reference: 'CONSENT-1',
    });

    // missing consent -> review required, no consent reference stored
    const noConsent = await new ClinicalScreeningService(
      asPrisma(prisma),
      new UnconfiguredScreeningConsent(),
      protocols as ScreeningProtocolPort,
    ).record(
      TENANT,
      ACTOR,
      SCOPE,
      recordDto({ intent_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }),
    );
    expect(noConsent.review_state).toBe('review_required');
    expect(noConsent.review_reason_codes).toEqual(['consent_missing']);
    expect(rows[1].consent_reference).toBeNull();

    // invalid unit -> review required
    const badUnit = await service.record(
      TENANT,
      ACTOR,
      SCOPE,
      recordDto({
        intent_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        measured_unit: 'kg',
      }),
    );
    expect(badUnit.review_reason_codes).toEqual(['unit_invalid']);

    // unknown protocol version -> review required
    const badProtocol = await new ClinicalScreeningService(
      asPrisma(prisma),
      consent as ScreeningConsentPort,
      new UnconfiguredScreeningProtocols() as ScreeningProtocolPort,
    ).record(
      TENANT,
      ACTOR,
      SCOPE,
      recordDto({ intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' }),
    );
    expect(badProtocol.review_reason_codes).toEqual([
      'protocol_version_unapproved',
    ]);

    // correction appends version 2 and retains version 1 untouched
    const groupId = rows[0].observation_group_id as string;
    const corrected = await service.correct(
      TENANT,
      ACTOR,
      SCOPE,
      groupId,
      correctDto(),
    );
    expect(corrected.version_no).toBe(2);
    expect(rows[0]).toMatchObject({ version_no: 1, measured_value: 6 });
    expect(
      prisma.clinical_screening_observations.update,
    ).not.toHaveBeenCalled();
    expect(
      prisma.clinical_screening_observations.delete,
    ).not.toHaveBeenCalled();

    // access is private professional: only admin and nurse roles on the routes
    for (const method of ['record', 'correct']) {
      const roles = Reflect.getMetadata(
        'roles',
        ClinicalScreeningController.prototype[method as 'record' | 'correct'],
      );
      expect(roles).toEqual(expect.arrayContaining(['admin', 'nurse']));
      expect(roles).toHaveLength(2);
    }
  });
});
