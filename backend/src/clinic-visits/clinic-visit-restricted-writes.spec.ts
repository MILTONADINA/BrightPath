import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ClinicVisitsService } from './clinic-visits.service';
import { ClinicalEncounterCorrectionService } from '../clinical-encounters/clinical-encounter-correction.service';
import {
  CLINICAL_AUTHORITY_PORT,
  CLINICAL_CONSENT_PORT,
} from '../clinical-encounters/clinical-encounter.ports';
import { CorrectClinicalEncounterDto } from '../clinical-encounters/dto/correct-clinical-encounter.dto';
import type { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import type { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Independent verification (2026-11-28, migration 20261128103000): a clinic
 * visit an erasure RESTRICTED is refused by every write — update, delete,
 * client-id create, intent replay and encounter correction — exactly as an
 * absent visit is refused, and none of them writes a visit, item, version or
 * ledger row. The fake client filters rows by the `where` each call passes, so
 * a write path that drops `restricted_at: null` reaches the restricted row and
 * fails these tests.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const STUDENT = 'stu-a';
const ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const INTENT = '5f0c2a10-0000-4000-8000-0000000000a2';
const RESTRICTED = '44444444-4444-4444-8444-444444444444';
const ABSENT = '55555555-5555-4555-8555-555555555555';
const LIVE = '66666666-6666-4666-8666-666666666666';
const POLICY = '77777777-7777-4777-8777-777777777777';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

type Row = Record<string, unknown>;

const visit = (id: string, over: Row = {}): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: STUDENT,
  version_no: 1,
  visit_date: new Date('2026-06-04T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T14:30:00.000Z'),
  complaint: 'Headache',
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: true,
  attended_by: ACTOR,
  notes: null,
  status: 'observation',
  deleted_at: null,
  restricted_at: null,
  restriction_reason: null,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

/** Prisma `where` semantics for the shapes these paths use. */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    const have = row[key] ?? null;
    if (want === undefined) return true;
    if (want === null) return have === null;
    if (want instanceof Date || typeof want !== 'object') return have === want;
    const ops = want as { in?: unknown[]; not?: unknown };
    if (ops.in) return ops.in.includes(have);
    if ('not' in ops && ops.not === null) return have !== null;
    throw new Error(`unsupported where ${key}`);
  });
}

function makePrisma(visits: Row[]) {
  const writes: string[] = [];
  const write = (name: string) => writes.push(name);
  const prisma = {
    writes,
    visits,
    $transaction: jest.fn(),
    clinic_visits: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          visits.find((v) => matches(v, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        write('clinic_visits.create');
        return visit(String(data.id ?? LIVE), data);
      }),
      updateMany: jest.fn(async ({ where }: { where: Row }) => {
        const hit = visits.filter((v) => matches(v, where));
        if (hit.length) write('clinic_visits.updateMany');
        return { count: hit.length };
      }),
      updateManyAndReturn: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hit = visits.filter((v) => matches(v, where));
          if (hit.length) write('clinic_visits.updateManyAndReturn');
          return hit.map((v) => ({ ...v, ...data }));
        },
      ),
    },
    clinic_visit_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async (args: { data: Row }) => {
        write('clinic_visit_intents.create');
        return args.data;
      }),
    },
    clinic_visit_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async () => {
        write('clinic_visit_versions.create');
        return {};
      }),
    },
    clinic_visit_items: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn(async () => {
        write('clinic_visit_items.updateMany');
        return { count: 0 };
      }),
      create: jest.fn(async () => {
        write('clinic_visit_items.create');
        return {};
      }),
    },
    clinical_consent_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: POLICY, version_no: 1 }),
    },
    students: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        where.id === STUDENT ? { id: STUDENT, organization_id: SCHOOL } : null,
      ),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  return prisma;
}

type FakePrisma = ReturnType<typeof makePrisma>;

/** The shipped services, wired to the fake client through Nest DI. */
async function services(prisma: FakePrisma) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ClinicVisitsService,
      ClinicalEncounterCorrectionService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: CLINICAL_CONSENT_PORT,
        useValue: { assentForCorrection: jest.fn().mockResolvedValue(true) },
      },
      {
        provide: CLINICAL_AUTHORITY_PORT,
        useValue: {
          hasEncounterCorrectionAuthority: jest.fn().mockResolvedValue(true),
        },
      },
    ],
  }).compile();
  return {
    visits: moduleRef.get(ClinicVisitsService),
    correction: moduleRef.get(ClinicalEncounterCorrectionService),
  };
}

const restrictedVisit = () =>
  visit(RESTRICTED, {
    restricted_at: new Date('2026-11-28T10:00:00.000Z'),
    restriction_reason: 'ERASURE_GUARDED_HISTORY',
  });

/** The refusal a call produces: class and message, nothing else. */
async function refusal(call: () => Promise<unknown>) {
  try {
    await call();
  } catch (error) {
    return {
      type: (error as Error).constructor.name,
      status: (error as NotFoundException).getStatus?.(),
      message: (error as Error).message.split(RESTRICTED).join('<id>'),
    };
  }
  throw new Error('not refused');
}

const absentRefusal = (message: string) => message.split(ABSENT).join('<id>');

describe('a restricted clinic visit refuses every write exactly like an absent one', () => {
  let prisma: FakePrisma;
  let service: ClinicVisitsService;

  beforeEach(async () => {
    prisma = makePrisma([restrictedVisit(), visit(LIVE)]);
    service = (await services(prisma)).visits;
  });

  const updateDto = {
    intent_id: INTENT,
    diagnosis: 'x',
  } as UpdateClinicVisitDto;

  it('an update (and its clinical item) is refused with the absent-visit 404 and writes nothing', async () => {
    const restricted = await refusal(() =>
      service.update(TENANT, RESTRICTED, updateDto, SCOPE, ACTOR),
    );
    const absent = await refusal(() =>
      service.update(TENANT, ABSENT, updateDto, SCOPE, ACTOR),
    );
    expect(restricted).toEqual({
      ...absent,
      message: absentRefusal(absent.message),
    });
    expect(restricted.type).toBe('NotFoundException');
    expect(prisma.writes).toEqual([]);
  });

  it('a delete is refused with the absent-visit 404 and writes no ledger row', async () => {
    const restricted = await refusal(() =>
      service.remove(TENANT, RESTRICTED, INTENT, SCOPE, ACTOR),
    );
    const absent = await refusal(() =>
      service.remove(TENANT, ABSENT, INTENT, SCOPE, ACTOR),
    );
    expect(restricted).toEqual({
      ...absent,
      message: absentRefusal(absent.message),
    });
    expect(prisma.writes).toEqual([]);
  });

  it('a delete racing an erasure (restricted after the live lookup) writes no ledger row and answers 404', async () => {
    const racing = visit(RESTRICTED);
    prisma = makePrisma([racing]);
    service = (await services(prisma)).visits;
    prisma.clinic_visits.findFirst.mockImplementationOnce(async () => {
      const live = { ...racing };
      racing.restricted_at = new Date('2026-11-28T10:00:00.000Z');
      racing.restriction_reason = 'ERASURE_GUARDED_HISTORY';
      return live;
    });
    const raced = await refusal(() =>
      service.remove(TENANT, RESTRICTED, INTENT, SCOPE, ACTOR),
    );
    expect(raced).toEqual({
      type: 'NotFoundException',
      status: 404,
      message: 'Clinic visit <id> not found',
    });
    expect(prisma.clinic_visit_intents.create).not.toHaveBeenCalled();
    expect(prisma.writes).toEqual([]);
  });

  it('a create that names a restricted visit id is refused and creates no visit, item or intent', async () => {
    const dto = {
      intent_id: INTENT,
      id: RESTRICTED,
      student_id: STUDENT,
      complaint: 'Headache',
      diagnosis: 'x',
      visit_date: '2026-06-04',
    } as CreateClinicVisitDto;
    const restricted = await refusal(() =>
      service.create(TENANT, dto, ACTOR, SCOPE),
    );
    expect(restricted).toEqual({
      type: 'NotFoundException',
      status: 404,
      message: 'Clinic visit not found',
    });
    expect(prisma.writes).toEqual([]);
  });

  it('an intent replay that points at a restricted visit answers 404 and returns none of it', async () => {
    const dto = {
      intent_id: INTENT,
      student_id: STUDENT,
      complaint: 'Headache',
      visit_date: '2026-06-04',
    } as CreateClinicVisitDto;
    // Record the ledger row a first create would have written for this intent.
    await service.create(TENANT, dto, ACTOR, SCOPE);
    const [ledger] = prisma.clinic_visit_intents.create.mock.calls[0];
    prisma.clinic_visit_intents.findFirst.mockResolvedValue({
      ...ledger.data,
      visit_id: RESTRICTED,
    });
    prisma.writes.length = 0;
    const replay = await refusal(() =>
      service.create(TENANT, dto, ACTOR, SCOPE),
    );
    expect(replay).toEqual({
      type: 'NotFoundException',
      status: 404,
      message: 'Clinic visit not found',
    });
    expect(prisma.writes).toEqual([]);
  });

  it('an unrestricted visit is still writable through the same paths (control)', async () => {
    await service.update(TENANT, LIVE, updateDto, SCOPE, ACTOR);
    expect(prisma.writes).toContain('clinic_visits.updateManyAndReturn');
    expect(prisma.writes).toContain('clinic_visit_intents.create');
  });
});

describe('a restricted clinical encounter refuses a correction exactly like an absent one', () => {
  it('no new version, item or visit write; the same 404 body as an unknown encounter', async () => {
    const prisma = makePrisma([restrictedVisit()]);
    const service = (await services(prisma)).correction;
    const dto = Object.assign(new CorrectClinicalEncounterDto(), {
      base_version: 1,
      reason: 'Diagnosis corrected after review',
      diagnosis: 'Tension headache',
      intent_id: INTENT,
    });
    const restricted = await refusal(() =>
      service.correct(TENANT, ACTOR, SCOPE, RESTRICTED, dto),
    );
    const absent = await refusal(() =>
      service.correct(TENANT, ACTOR, SCOPE, ABSENT, dto),
    );
    expect(restricted).toEqual(absent);
    expect(restricted).toEqual({
      type: 'NotFoundException',
      status: 404,
      message: 'Clinical encounter not found',
    });
    expect(prisma.writes).toEqual([]);
  });
});
