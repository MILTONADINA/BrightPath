import { localePolicyActor } from './locale-policy-request';
import { LocalePolicySubjectWriteCheck } from './locale-policy-subject-write-check';
/**
 * features/feature-24 VR-1 (PROVISIONAL, ledger BM-092), over HTTP with the real
 * guard chain: real release admission, real capability guard and reader, and a
 * school administrator who holds an access_grants row and nothing else. Only the
 * session is stubbed. In a release-restricted runtime the signed manifest's
 * decision is put on the request, as the global release guard does, so that the
 * operation is admitted and what is proved is that the variant stays withheld.
 */
import { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  catalogueOperationIdForRoute,
  RELEASE_AUTHORITY_ADMISSION,
} from '../release-authority/release-authority-gate.helper';
import { LocalePolicySettingsController } from '../settings/locale-policy.controller';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import {
  ACTOR,
  mockPrisma,
  neutralVariantRow,
  SCHOOL,
  structureRow,
  TENANT,
  VARIANT,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyLevelStructureController } from './locale-policy-level-structure.controller';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import {
  hoursFromNow,
  type Row,
  table,
} from './locale-policy-stored-rows.spec-helper';
import { LocalePolicySubjectController } from './locale-policy-subject.controller';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

type Variant = ReturnType<typeof neutralVariantRow>;
type Posture = { name: string; env: string | undefined; restricted: boolean };

const POSTURES: Posture[] = [
  { name: 'test', env: 'test', restricted: false },
  { name: 'development', env: 'development', restricted: false },
  { name: 'production', env: 'production', restricted: true },
  { name: 'unknown marker', env: 'staging', restricted: true },
  { name: 'missing marker', env: undefined, restricted: true },
];

const CALLS = {
  view: ['GET', '/settings/locale-policy'],
  level: ['POST', '/academic/level-structures'],
  subject: ['POST', '/academic/subject-versions'],
} as const;

const administratorGrant: Row = {
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: ACTOR,
  granted_by: 'issuer',
  role: 'school_administrator',
  operations: [],
  purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  status: 'ACTIVE',
  effective_from: hoursFromNow(-1),
  effective_to: hoursFromNow(1),
};

const saved = process.env.NODE_ENV;
afterEach(() => {
  process.env.NODE_ENV = saved;
});

interface Ask {
  variant?: Variant;
  impersonated?: boolean;
  /** A restricted runtime has no decision when no signed manifest names it. */
  unsigned?: boolean;
}

async function ask(
  posture: Posture,
  call: keyof typeof CALLS,
  { variant = neutralVariantRow(), impersonated, unsigned }: Ask = {},
) {
  if (posture.env === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = posture.env;
  const grants = table([administratorGrant]);
  const grantReads = jest.fn(grants.findMany);
  const db = Object.assign(mockPrisma(), {
    access_grants: { ...grants, findMany: grantReads },
    access_grant_revocations: table([]),
  });
  const school = table([
    {
      id: SCHOOL,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
  ]);
  db.organizations.findFirst.mockImplementation(school.findFirst);
  db.organizations.findMany.mockImplementation(school.findMany);
  // SV-7: a level write compares the variant with the school's taxonomy type.
  db.institution_taxonomy_versions.findFirst.mockResolvedValue({
    institution_type: variant.institution_types[0],
  });
  db.institution_schema_variants.findUnique.mockResolvedValue(variant);
  db.institution_schema_variants.findMany.mockResolvedValue([variant]);
  db.academic_level_structures.create.mockResolvedValue(structureRow());
  const moduleRef = await Test.createTestingModule({
    controllers: [
      LocalePolicyLevelStructureController,
      LocalePolicySubjectController,
      LocalePolicySettingsController,
    ],
    providers: [
      LocalePolicyCapabilityGuard,
      LocalePolicyCapabilityService,
      LocalePolicyLevelStructureService,
      LocalePolicySubjectService,
      {
        provide: LocalePolicySubjectWriteCheck,
        useValue: { actor: localePolicyActor },
      },
      { provide: PrismaService, useValue: db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: ACTOR,
          tenant_id: TENANT,
          ...(impersonated && { impersonationSessionId: 'session' }),
        };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  const [method, path] = CALLS[call];
  const operationId = catalogueOperationIdForRoute(method, `/api/v1${path}`);
  if (posture.restricted && !unsigned)
    app.use((req: Row, _res: unknown, next: () => void) => {
      Object.assign(req, {
        [RELEASE_AUTHORITY_ADMISSION]: { operation_id: operationId },
      });
      next();
    });
  await app.init();
  try {
    const server = request(app.getHttpServer() as never);
    const common = {
      intent_id: 'intent-variant-0001',
      organization_id: SCHOOL,
      schema_variant_id: VARIANT,
      effective_from: '2027-01-01',
    };
    const answer =
      call === 'view'
        ? await server.get(`/api/v1${path}`).query({ organization_id: SCHOOL })
        : await server
            .post(`/api/v1${path}`)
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
    return {
      answer,
      written: db.academic_level_structures.create.mock.calls.length,
      grantReads: grantReads.mock.calls.length,
    };
  } finally {
    await app.close();
  }
}

const offered = (body: unknown) =>
  (body as { variants: { code: string }[] }).variants.map((v) => v.code);

describe.each(POSTURES)('VR-1 runtime: $name', (posture) => {
  const open = !posture.restricted;

  it(`${open ? 'offers' : 'does not offer'} the provisional variant to the administrator`, async () => {
    const { answer, grantReads } = await ask(posture, 'view');
    expect(answer.status).toBe(200);
    expect(grantReads).toBeGreaterThan(0);
    expect(offered(answer.body)).toEqual(open ? ['SCHOOL-DEFINED'] : []);
  });

  it(`${open ? 'adopts' : 'refuses'} the provisional variant for a level structure`, async () => {
    const { answer, written } = await ask(posture, 'level');
    if (open) {
      expect(answer.status).toBe(201);
      expect(written).toBe(1);
      return;
    }
    expect(answer.status).toBe(422);
    expect(JSON.stringify(answer.body)).toContain('LOCALE.VARIANT_UNAVAILABLE');
    expect(written).toBe(0);
  });

  it('leaves a variant that is not listed as it was', async () => {
    const variant = neutralVariantRow({ code: 'SCHOOL-OWN' });
    const view = await ask(posture, 'view', { variant });
    expect(offered(view.answer.body)).toEqual(['SCHOOL-OWN']);
    const create = await ask(posture, 'level', { variant });
    expect([create.answer.status, create.written]).toEqual([201, 1]);
  });

  it.each(['view', 'level'] as const)(
    'refuses an impersonated session before any grant is read: %s',
    async (call) => {
      const { answer, grantReads, written } = await ask(posture, call, {
        impersonated: true,
      });
      expect([answer.status, grantReads, written]).toEqual([403, 0, 0]);
    },
  );

  it('keeps subject operations refused by their register cells', async () => {
    const { answer } = await ask(posture, 'subject');
    expect(answer.status).toBe(404);
  });
});

describe('VR-1 a restricted runtime with no signed manifest', () => {
  it.each(['view', 'level'] as const)('refuses the route: %s', async (call) => {
    const { answer, written } = await ask(POSTURES[2], call, {
      unsigned: true,
    });
    expect([answer.status, written]).toEqual([404, 0]);
  });
});
