/**
 * features/feature-24 VR-1 (PROVISIONAL, ledger BM-092), over HTTP: the real
 * controllers, services and settings view. The admission guard is stood in for
 * in two places only: in a release-restricted runtime, as if a signed manifest
 * admitted the operation (the variant must stay withheld then too), and for the
 * subject operations, which their PENDING register cells still refuse in every
 * runtime.
 */
import { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicySettingsController } from '../settings/locale-policy.controller';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import {
  ACTOR,
  mockPrisma,
  neutralVariantRow,
  SCHOOL,
  structureRow,
  subjectRow,
  TENANT,
  VARIANT,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyLevelStructureController } from './locale-policy-level-structure.controller';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicySubjectController } from './locale-policy-subject.controller';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

type Row = ReturnType<typeof neutralVariantRow>;
type Posture = { name: string; env: string | undefined; restricted: boolean };

const POSTURES: Posture[] = [
  { name: 'test', env: 'test', restricted: false },
  { name: 'development', env: 'development', restricted: false },
  { name: 'production', env: 'production', restricted: true },
  { name: 'unknown marker', env: 'staging', restricted: true },
  { name: 'missing marker', env: undefined, restricted: true },
];

const saved = process.env.NODE_ENV;
afterEach(() => {
  process.env.NODE_ENV = saved;
});

async function ask(
  posture: Posture,
  variant: Row,
  call: 'view' | 'level' | 'subject',
) {
  if (posture.env === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = posture.env;
  const db = mockPrisma();
  db.organizations.findFirst.mockResolvedValue({ id: SCHOOL, type: 'school' });
  db.institution_schema_variants.findUnique.mockResolvedValue(variant);
  db.institution_schema_variants.findMany.mockResolvedValue([variant]);
  db.academic_level_structures.create.mockResolvedValue(structureRow());
  db.academic_subject_versions.create.mockResolvedValue(subjectRow());
  const builder = Test.createTestingModule({
    controllers: [
      LocalePolicyLevelStructureController,
      LocalePolicySubjectController,
      LocalePolicySettingsController,
    ],
    providers: [
      LocalePolicyCapabilityGuard,
      {
        provide: LocalePolicyCapabilityService,
        useValue: { organizationsWith: () => Promise.resolve([SCHOOL]) },
      },
      LocalePolicyLevelStructureService,
      LocalePolicySubjectService,
      { provide: PrismaService, useValue: db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: ACTOR,
          tenant_id: TENANT,
        };
        return true;
      },
    });
  if (posture.restricted || call === 'subject')
    builder
      .overrideGuard(LocalePolicyAdmissionGuard)
      .useValue({ canActivate: () => true });
  const app = (await builder.compile()).createNestApplication();
  await app.init();
  try {
    const server = () => request(app.getHttpServer() as never);
    const common = {
      intent_id: 'intent-variant-0001',
      organization_id: SCHOOL,
      schema_variant_id: VARIANT,
      effective_from: '2027-01-01',
    };
    const answer =
      call === 'view'
        ? await server()
            .get('/settings/locale-policy')
            .query({ organization_id: SCHOOL })
        : await server()
            .post(
              call === 'level'
                ? '/academic/level-structures'
                : '/academic/subject-versions',
            )
            .set('idempotency-key', common.intent_id)
            .send(
              call === 'level'
                ? {
                    ...common,
                    levels: [{ code: 'G1', name: 'Grade 1', ordinal: 1 }],
                  }
                : {
                    ...common,
                    code: 'MATH',
                    name: 'Mathematics',
                    curriculum_version: '2027',
                  },
            );
    const written =
      db.academic_level_structures.create.mock.calls.length +
      db.academic_subject_versions.create.mock.calls.length;
    return { answer, written };
  } finally {
    await app.close();
  }
}

const offered = (body: { variants: { code: string }[] }) =>
  body.variants.map((v) => v.code);

describe.each(POSTURES)('VR-1 runtime: $name', (posture) => {
  const open = !posture.restricted;

  it(`${open ? 'offers' : 'does not offer'} the provisional variant`, async () => {
    const { answer } = await ask(posture, neutralVariantRow(), 'view');
    expect(answer.status).toBe(200);
    expect(offered(answer.body as { variants: { code: string }[] })).toEqual(
      open ? ['SCHOOL-DEFINED'] : [],
    );
  });

  it.each(['level', 'subject'] as const)(
    `${open ? 'adopts' : 'refuses'} the provisional variant for a %s`,
    async (call) => {
      const { answer, written } = await ask(posture, neutralVariantRow(), call);
      if (open) {
        expect(answer.status).toBe(201);
        expect(written).toBe(1);
        return;
      }
      expect(answer.status).toBe(422);
      expect(JSON.stringify(answer.body)).toContain(
        'LOCALE.VARIANT_UNAVAILABLE',
      );
      expect(written).toBe(0);
    },
  );

  it.each(['view', 'level', 'subject'] as const)(
    'leaves a variant that is not listed as it was: %s',
    async (call) => {
      const own = neutralVariantRow({ code: 'SCHOOL-OWN' });
      const { answer, written } = await ask(posture, own, call);
      if (call === 'view')
        expect(
          offered(answer.body as { variants: { code: string }[] }),
        ).toEqual(['SCHOOL-OWN']);
      else expect([answer.status, written]).toEqual([201, 1]);
    },
  );
});
