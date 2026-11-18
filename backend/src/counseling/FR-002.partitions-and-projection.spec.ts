import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CASE_SUMMARY_SELECT } from './counseling-case-summary.helper';
import { CounselingCaseSummaryService } from './counseling-case-summary.service';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import { toReferralStatusDto } from './counseling-referral.helper';
import { CounselingReferralsService } from './counseling-referrals.service';
import { CounselingSafeguardingService } from './counseling-safeguarding.service';
import { CounselingModule } from './counseling.module';
import { CreateReferralDto, ReferralStatusDto } from './dto/referral.dto';

/**
 * FR-002 (BP-COUNSEL-CASE-PRIVACY-001, AC BP-COUNSEL-CASE-PRIVACY-AC-001):
 * referral minimums, professional notes, safeguarding evidence and disclosure
 * are separate partitions; the referrer receives only the status projection;
 * no grade, attendance, health or finance value can become a hidden risk score.
 */
const TENANT = '10000000-0000-4000-8000-000000002001';
const SCHOOL = '20000000-0000-4000-8000-000000002001';
const TEACHER = '30000000-0000-4000-8000-000000002001';
const COUNSELLOR = '30000000-0000-4000-8000-000000002002';
const STAFF = '40000000-0000-4000-8000-000000002001';
const LEARNER = '50000000-0000-4000-8000-000000002001';
const CASE_ID = '60000000-0000-4000-8000-000000002001';
const REFERRAL_ID = '60000000-0000-4000-8000-000000002002';
const INTENT = '70000000-0000-4000-8000-000000002001';

/** Any delegate whose name matches this is a forbidden data source. */
const FORBIDDEN_SOURCE =
  /attendance|grade|exam|assessment|mark|health|medical|clinic|nurse|finance|fee|invoice|payment|ledger|risk/i;

const SWAGGER_PROPERTIES = 'swagger/apiModelPropertiesArray';

function swaggerProperties(dto: new () => unknown): string[] {
  const props = (Reflect.getMetadata(SWAGGER_PROPERTIES, dto.prototype) ??
    []) as string[];
  return props.map((prop) => prop.replace(/^:/, '')).sort();
}

/** Wraps a Prisma double so every delegate the code path touches is recorded. */
function recording<T extends object>(target: T, accessed: Set<string>): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      if (typeof prop === 'string' && !prop.startsWith('$')) accessed.add(prop);
      return Reflect.get(obj, prop, receiver);
    },
  });
}

/** Reads one model block from the Prisma schema as its field-name list. */
function modelFields(schema: string, model: string): string[] {
  const match = new RegExp(`^model ${model} \\{([\\s\\S]*?)^\\}`, 'm').exec(
    schema,
  );
  if (!match) throw new Error(`model ${model} is absent from the schema`);
  return match[1]
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('@@') && !line.startsWith('//'))
    .map((line) => line.split(/\s+/)[0]);
}

const schema = readFileSync(
  join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
  'utf8',
);

function referralHarness(accessed: Set<string>) {
  const rows: Record<string, unknown>[] = [];
  const base = {
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
    },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: STAFF }) },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'enrolment-1' }),
    },
    counseling_referrals: {
      findFirst: jest.fn(() => Promise.resolve(rows[0] ?? null)),
      findMany: jest.fn(() => Promise.resolve([...rows])),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: REFERRAL_ID,
          status: 'submitted',
          status_at: new Date('2026-11-12T08:00:00.000Z'),
          created_at: new Date('2026-11-12T08:00:00.000Z'),
          ...data,
        };
        rows.push(row);
        return Promise.resolve(row);
      }),
    },
  };
  const tx = recording(base, accessed);
  const prisma = recording(
    { ...base, $transaction: jest.fn((cb) => cb(tx)) },
    accessed,
  );
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn(
      (_t: string, _s: string, _a: string, id: string) =>
        Promise.resolve(id === 'counseling.referral.create'),
    ),
  };
  return new CounselingReferralsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as CounselingCapabilityService,
  );
}

describe('FR-002 BP-COUNSEL-CASE-PRIVACY-001: separate partitions and a status-only referrer projection', () => {
  it('referral, note, safeguarding and disclosure are separate Prisma models', () => {
    const partitions = [
      'counseling_referrals',
      'counseling_case_note_versions',
      'counseling_safeguarding_holds',
      'counseling_disclosures',
    ];
    const fields = partitions.map((model) => modelFields(schema, model));
    expect(new Set(partitions).size).toBe(4);
    // The referral partition carries no note body, evidence, disclosure or risk.
    const referral = fields[0];
    for (const leak of referral) {
      expect(leak).not.toMatch(/body|note|evidence|disclos|lawful|risk|score/i);
    }
    // No partition stores a hidden risk value of any kind.
    for (const list of fields) {
      for (const field of list) expect(field).not.toMatch(/risk|score/i);
    }
  });

  it('referral, note, safeguarding and disclosure are served by separate services', () => {
    const providers = Reflect.getMetadata(
      'providers',
      CounselingModule,
    ) as unknown[];
    const services = [
      CounselingReferralsService,
      CounselingCaseNotesService,
      CounselingSafeguardingService,
      CounselingDisclosureService,
    ];
    expect(new Set(services).size).toBe(4);
    for (const service of services) expect(providers).toContain(service);
  });

  it('the referrer projection is exactly {id, status, status_at}', () => {
    const projection = toReferralStatusDto({
      id: REFERRAL_ID,
      status: 'submitted',
      status_at: new Date('2026-11-12T08:00:00.000Z'),
      request_digest: 'digest',
      // Columns of the stored row that must never reach the referrer.
      reason_short: 'private reason',
      learner_id: LEARNER,
      category_code: 'wellbeing',
    } as Parameters<typeof toReferralStatusDto>[0]);
    expect(Object.keys(projection).sort()).toEqual([
      'id',
      'status',
      'status_at',
    ]);
    expect(swaggerProperties(ReferralStatusDto)).toEqual([
      'id',
      'status',
      'status_at',
    ]);
  });

  it('the referral DTO has no risk, note or attendance/grade/health/finance field, and rejects one', async () => {
    expect(swaggerProperties(CreateReferralDto)).toEqual([
      'category_code',
      'intent_id',
      'learner_id',
      'reason_short',
    ]);
    const dto = plainToInstance(CreateReferralDto, {
      learner_id: LEARNER,
      category_code: 'wellbeing',
      intent_id: INTENT,
      risk_score: 0.9,
      attendance_rate: 0.4,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((error) => error.property).sort()).toEqual([
      'attendance_rate',
      'risk_score',
    ]);
  });

  it('data flow: the referral create and list paths read no attendance, grade, health or finance model', async () => {
    const accessed = new Set<string>();
    const service = referralHarness(accessed);
    const teacher: CounselingActor = { tenantId: TENANT, actorId: TEACHER };
    const created = await service.createReferral(teacher, {
      learner_id: LEARNER,
      category_code: 'wellbeing',
      reason_short: 'Seems withdrawn',
      intent_id: INTENT,
    } as CreateReferralDto);
    const page = await service.listMine(teacher, { limit: 25 });
    expect(Object.keys(created).sort()).toEqual(['id', 'status', 'status_at']);
    for (const item of page.items) {
      expect(Object.keys(item).sort()).toEqual(['id', 'status', 'status_at']);
    }
    expect([...accessed].sort()).toEqual([
      'counseling_referrals',
      'staff',
      'student_enrollments',
      'students',
    ]);
    for (const delegate of accessed) {
      expect(delegate).not.toMatch(FORBIDDEN_SOURCE);
    }
  });

  it('data flow: the case summary path reads only the case and assignment models and selects no risk column', async () => {
    const accessed = new Set<string>();
    const prisma = recording(
      {
        counseling_cases: {
          findFirst: jest.fn(
            ({ select }: { select: Record<string, boolean> }) =>
              Promise.resolve(
                select && 'lifecycle_state' in select
                  ? {
                      id: CASE_ID,
                      referral_id: REFERRAL_ID,
                      lifecycle_state: 'open',
                    }
                  : { id: CASE_ID, organization_id: SCHOOL },
              ),
          ),
        },
        counseling_case_assignments: {
          findFirst: jest.fn().mockResolvedValue({ id: 'assignment' }),
        },
      },
      accessed,
    );
    const audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    const capability = { has: jest.fn().mockResolvedValue(true) };
    const service = new CounselingCaseSummaryService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      capability as unknown as CounselingCapabilityService,
    );
    await service.readSummary(
      { tenantId: TENANT, actorId: COUNSELLOR },
      CASE_ID,
    );
    expect([...accessed].sort()).toEqual([
      'counseling_case_assignments',
      'counseling_cases',
    ]);
    expect(Object.keys(CASE_SUMMARY_SELECT).sort()).toEqual([
      'id',
      'lifecycle_state',
      'referral_id',
    ]);
    for (const column of Object.keys(CASE_SUMMARY_SELECT)) {
      expect(column).not.toMatch(FORBIDDEN_SOURCE);
    }
  });
});
