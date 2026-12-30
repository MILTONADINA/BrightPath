import { NotFoundException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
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
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * US-07.6 (BP-HEALTH-SCREENING-AC-001) independent test: record screening with
 * invalid units, an unknown protocol version and missing consent; each is held
 * for review (stored, not silently dropped, never a diagnosis or exclusion); a
 * valid record stays private to the professional projection; a correction keeps
 * the earlier version. Driven through the controller over a stateful Prisma mock.
 */

const TENANT = 'tenant-us076';
const SCHOOL = 'school-leaf-a';
const NURSE = 'user-screening-nurse';
const LEARNER = '11111111-1111-4111-8111-111111111111';
const PROTOCOL = 'hearing-pure-tone';
const APPROVED_VERSION = 3;
const UNIT = 'dB_HL';
const CONSENT_REF = 'consent-ref-us076';

const asPrisma = (value: object) => value as PrismaService;

let intentSeq = 0;
const nextIntent = () =>
  `00000000-0000-4000-8000-${String(++intentSeq).padStart(12, '0')}`;

const recordDto = (over: Partial<RecordScreeningObservationDto> = {}) =>
  Object.assign(new RecordScreeningObservationDto(), {
    learner_id: LEARNER,
    intent_id: nextIntent(),
    protocol_id: PROTOCOL,
    protocol_version: APPROVED_VERSION,
    measured_value: 25,
    measured_unit: UNIT,
    ...over,
  });

const correctDto = (
  base_version_no: number,
  over: Partial<CorrectScreeningObservationDto> = {},
) =>
  Object.assign(new CorrectScreeningObservationDto(), {
    intent_id: nextIntent(),
    base_version_no,
    protocol_id: PROTOCOL,
    protocol_version: APPROVED_VERSION,
    measured_value: 30,
    measured_unit: UNIT,
    ...over,
  });

const req = () =>
  ({
    user: { tenant_id: TENANT, sub: NURSE },
    organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
  }) as never;

type Row = Record<string, unknown>;

const RESULT_KEYS = [
  'id',
  'observation_group_id',
  'replayed',
  'review_reason_codes',
  'review_state',
  'version_no',
].sort();

const CLINICAL_CONCLUSION = /diagnos|exclu|eligib|outcome|verdict/i;

describe('US-07.6 record a consented screening observation', () => {
  let rows: Row[];
  let prisma: {
    students: { findFirst: jest.Mock };
    clinical_screening_observations: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      delete: jest.Mock;
    };
  };
  let consent: { hasScreeningConsent: jest.Mock };
  let protocols: { approvedUnits: jest.Mock };
  let controller: ClinicalScreeningController;

  const build = (
    c: ScreeningConsentPort = consent,
    p: ScreeningProtocolPort = protocols,
  ) =>
    new ClinicalScreeningController(
      new ClinicalScreeningService(asPrisma(prisma), c, p),
    );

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
            Object.entries(where as Row).every(([k, v]) => r[k] === v),
          );
          if (orderBy) {
            found.sort(
              (a, b) => (b.version_no as number) - (a.version_no as number),
            );
          }
          return found[0] ?? null;
        }),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = { id: `obs-${rows.length + 1}`, ...data };
          rows.push(row);
          return row;
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
    };
    consent = {
      hasScreeningConsent: jest.fn(async ({ learnerId }) =>
        learnerId === LEARNER ? { consentReference: CONSENT_REF } : null,
      ),
    };
    protocols = {
      approvedUnits: jest.fn(async ({ protocolId, protocolVersion }) =>
        protocolId === PROTOCOL && protocolVersion === APPROVED_VERSION
          ? [UNIT]
          : null,
      ),
    };
    controller = build();
  });

  it('US-07.6 invalid units, an unknown protocol version and missing consent are each held for review, stored and returned', async () => {
    const invalidUnit = await controller.record(
      recordDto({ measured_unit: 'percent' }),
      req(),
    );
    const unknownVersion = await controller.record(
      recordDto({ protocol_version: 99 }),
      req(),
    );
    consent.hasScreeningConsent.mockResolvedValueOnce(null);
    const noConsent = await controller.record(recordDto(), req());

    expect(invalidUnit).toMatchObject({
      review_state: 'review_required',
      review_reason_codes: ['unit_invalid'],
      replayed: false,
    });
    expect(unknownVersion).toMatchObject({
      review_state: 'review_required',
      review_reason_codes: ['protocol_version_unapproved'],
    });
    expect(noConsent).toMatchObject({
      review_state: 'review_required',
      review_reason_codes: ['consent_missing'],
    });
    // Held, not silently rejected: each one is a stored observation version.
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.review_state)).toEqual([
      'review_required',
      'review_required',
      'review_required',
    ]);
    // Missing consent stores no consent reference rather than inventing one.
    expect(rows[2].consent_reference).toBeNull();
  });

  it('US-07.6 every defect at once is held with every reason, never collapsed into one verdict', async () => {
    consent.hasScreeningConsent.mockResolvedValueOnce(null);
    const result = await controller.record(
      recordDto({ protocol_version: 1 }),
      req(),
    );
    expect(result.review_state).toBe('review_required');
    expect(result.review_reason_codes).toEqual([
      'consent_missing',
      'protocol_version_unapproved',
    ]);
  });

  it('US-07.6 with no consent source or protocol registry configured, the observation is held for review, not recorded as valid', async () => {
    controller = build(
      new UnconfiguredScreeningConsent(),
      new UnconfiguredScreeningProtocols(),
    );
    const result = await controller.record(recordDto(), req());
    expect(result).toMatchObject({
      review_state: 'review_required',
      review_reason_codes: ['consent_missing', 'protocol_version_unapproved'],
    });
    expect(rows).toHaveLength(1);
  });

  it('US-07.6 a held observation is not a diagnosis or exclusion: no conclusion field is returned or stored', async () => {
    consent.hasScreeningConsent.mockResolvedValueOnce(null);
    const held = await controller.record(
      recordDto({ measured_unit: 'percent' }),
      req(),
    );
    const valid = await controller.record(recordDto(), req());
    for (const result of [held, valid]) {
      expect(Object.keys(result).sort()).toEqual(RESULT_KEYS);
      expect(['recorded', 'review_required']).toContain(result.review_state);
    }
    for (const row of rows) {
      expect(
        Object.keys(row).filter((k) => CLINICAL_CONCLUSION.test(k)),
      ).toEqual([]);
    }
    // Review reasons are server-computed codes, never a clinical conclusion.
    for (const code of [
      ...held.review_reason_codes,
      ...valid.review_reason_codes,
    ]) {
      expect([
        'consent_missing',
        'protocol_version_unapproved',
        'unit_invalid',
      ]).toContain(code);
    }
  });

  it('US-07.6 a valid record is recorded with the server-read consent reference and stays private: the response echoes no measurement, learner or consent', async () => {
    const result = await controller.record(recordDto(), req());
    expect(result).toMatchObject({
      version_no: 1,
      review_state: 'recorded',
      review_reason_codes: [],
    });
    expect(rows[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_id: LEARNER,
      actor_id: NURSE,
      consent_reference: CONSENT_REF,
      measured_unit: UNIT,
    });
    const echoed = JSON.stringify(result);
    expect(echoed).not.toContain(LEARNER);
    expect(echoed).not.toContain(CONSENT_REF);
    expect(echoed).not.toContain(UNIT);
    expect(echoed).not.toContain(PROTOCOL);
    expect(result).not.toHaveProperty('measured_value');
  });

  it('US-07.6 the only screening routes are professional writes: no read route exists for a general, guardian or learner audience', () => {
    const proto = ClinicalScreeningController.prototype as unknown as Record<
      string,
      Function
    >;
    const handlers = Object.getOwnPropertyNames(proto).filter(
      (name) =>
        name !== 'constructor' &&
        Reflect.getMetadata(METHOD_METADATA, proto[name]) !== undefined,
    );
    expect(handlers.sort()).toEqual(['correct', 'record']);
    for (const name of handlers) {
      expect(Reflect.getMetadata(METHOD_METADATA, proto[name])).toBe(
        RequestMethod.POST,
      );
      const roles = Reflect.getMetadata(ROLES_KEY, proto[name]) as string[];
      expect([...roles].sort()).toEqual(
        [UserRole.ADMIN, UserRole.NURSE].sort(),
      );
      expect(roles).not.toEqual(
        expect.arrayContaining([UserRole.PARENT, UserRole.STUDENT]),
      );
    }
  });

  it('US-07.6 an observation in another school is not reachable for correction', async () => {
    const held = await controller.record(
      recordDto({ measured_unit: 'percent' }),
      req(),
    );
    const otherSchool = {
      user: { tenant_id: TENANT, sub: NURSE },
      organizationScope: { tenantWide: false, organizationIds: ['school-b'] },
    } as never;
    await expect(
      controller.correct(held.observation_group_id, correctDto(1), otherSchool),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(rows).toHaveLength(1);
  });

  it('US-07.6 correcting a held observation appends a new version and keeps the earlier held version intact', async () => {
    const held = await controller.record(
      recordDto({ measured_unit: 'percent', measured_value: 40 }),
      req(),
    );
    const v1Snapshot = { ...rows[0] };
    const v2 = await controller.correct(
      held.observation_group_id,
      correctDto(1),
      req(),
    );
    expect(v2).toMatchObject({
      observation_group_id: held.observation_group_id,
      version_no: 2,
      review_state: 'recorded',
      review_reason_codes: [],
    });
    // A second correction keeps both earlier versions.
    const v3 = await controller.correct(
      held.observation_group_id,
      correctDto(2, { protocol_version: 99 }),
      req(),
    );
    expect(v3).toMatchObject({
      version_no: 3,
      review_state: 'review_required',
      review_reason_codes: ['protocol_version_unapproved'],
    });
    expect(rows.map((r) => r.version_no)).toEqual([1, 2, 3]);
    expect(rows[0]).toEqual(v1Snapshot);
    expect(rows[0]).toMatchObject({
      measured_unit: 'percent',
      measured_value: 40,
      review_state: 'review_required',
    });
    // The correction stays bound to the original learner and school.
    expect(rows[2]).toMatchObject({
      learner_id: LEARNER,
      organization_id: SCHOOL,
    });
    expect(
      prisma.clinical_screening_observations.update,
    ).not.toHaveBeenCalled();
    expect(
      prisma.clinical_screening_observations.updateMany,
    ).not.toHaveBeenCalled();
    expect(
      prisma.clinical_screening_observations.delete,
    ).not.toHaveBeenCalled();
  });

  it('US-07.6 every screening read is tenant-predicated and the consent and protocol checks name the leaf school', async () => {
    const held = await controller.record(recordDto(), req());
    await controller.correct(held.observation_group_id, correctDto(1), req());
    for (const [args] of [
      ...prisma.students.findFirst.mock.calls,
      ...prisma.clinical_screening_observations.findFirst.mock.calls,
    ]) {
      expect((args as { where: Row }).where).toMatchObject({
        tenant_id: TENANT,
      });
    }
    for (const [input] of consent.hasScreeningConsent.mock.calls) {
      expect(input).toMatchObject({
        tenantId: TENANT,
        organizationId: SCHOOL,
        learnerId: LEARNER,
      });
    }
    for (const [input] of protocols.approvedUnits.mock.calls) {
      expect(input).toMatchObject({ tenantId: TENANT, protocolId: PROTOCOL });
    }
  });
});
