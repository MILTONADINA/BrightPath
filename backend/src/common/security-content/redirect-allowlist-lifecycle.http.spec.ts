/**
 * Feature 33 FR-032 operator binding (J199). The real routes and guards over
 * stored grant rows: only the session is supplied (SupabaseGuard, the BFF
 * channel and the ceremony context), never an authorization decision.
 */
import 'reflect-metadata';
import {
  Global,
  Module,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  asRoot,
  grantStoreFake,
  seedOperator,
  type GrantStoreFake,
} from '../../auth/role-grants/role-grants.spec-helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRoster,
} from '../../auth/role-grants/authority-source.ports';
import {
  memoryRosterMark,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PurposeElevationVerifier } from '../../auth/web-credentials/purpose-elevation.helper';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.runtime';
import { PrismaService } from '../../prisma/prisma.service';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../guards/release-admission.guard';
import { BrightPathValidationPipe } from '../validation/brightpath-validation.pipe';
import { IdempotencyInterceptor } from '../interceptors/idempotency.interceptor';
import { GovernedFakeDb } from './governed-fake-db.spec-helper';
import { idempotencyStore } from './redirect-allowlist-keys.spec-helper';
import { RedirectAllowlistLifecycleModule } from './redirect-allowlist-lifecycle.module';

jest.mock('../../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
jest.mock('../../auth/web-ceremonies/ceremony-context.helper', () => ({
  resolveCeremonyContext: (_deps: unknown, req: { user: { sub: string } }) =>
    Promise.resolve({
      tenantId: null,
      userId: req.user.sub,
      sessionId: 'session-1',
      generation: 1,
    }),
}));

const BASE = '/platform/redirect-allowlist';
const DRAFTER = '70000000-0000-4000-8000-000000000001';
const APPROVER = '70000000-0000-4000-8000-000000000002';
const NOBODY = '70000000-0000-4000-8000-000000000003';
const INTENT = '70000000-0000-4000-8000-00000000000a';
const body = {
  intent_id: INTENT,
  reason: 'domain change',
  surface: 'portal',
  origins: ['https://a.example.org'],
};
const publication = {
  intent_id: INTENT,
  reason: 'approved',
  base_version: 0,
};
const DRAFT_DUTY = 'platform.redirect_allowlist.draft.create';
const PUBLISH_DUTY = 'platform.redirect_allowlist.publish';

/** A real signed roster naming each person for exactly the duties given. */
function signedRoster(duties: Record<string, string[]>): OperatorRoster {
  const from = new Date(Date.now() - 60_000);
  const to = new Date(Date.now() + 3_600_000);
  return rosterFixture({
    issuedAt: from,
    expiresAt: to,
    rawEntries: Object.entries(duties).map(([person_id, capabilities]) => ({
      person_id,
      capabilities,
      effective_from: from.toISOString(),
      expires_at: to.toISOString(),
      revoked: false,
    })),
  }).current() as OperatorRoster;
}

const session = {
  user: DRAFTER,
  bff: true,
  steppedUp: true,
  actor: undefined as string | undefined,
};

describe('feature 33 FR-032 redirect allowlist operator binding', () => {
  let app: INestApplication;
  let db: GovernedFakeDb;
  let grants: GrantStoreFake;
  let roster: OperatorRoster | null;

  beforeEach(async () => {
    Object.assign(session, {
      user: DRAFTER,
      bff: true,
      steppedUp: true,
      actor: undefined,
    });
    db = new GovernedFakeDb();
    grants = grantStoreFake();
    seedOperator(grants, { principal_id: DRAFTER });
    seedOperator(grants, { principal_id: APPROVER });
    roster = signedRoster({
      [DRAFTER]: [DRAFT_DUTY, PUBLISH_DUTY],
      [APPROVER]: [DRAFT_DUTY, PUBLISH_DUTY],
      [NOBODY]: [DRAFT_DUTY, PUBLISH_DUTY],
    });
    const stored: object = asRoot(grants);
    const keys = idempotencyStore();
    const prisma: typeof db.client = new Proxy(db.client, {
      get: (target, key: string) =>
        // The writing transaction reads the same grant rows.
        key === '$transaction'
          ? (work: (tx: unknown) => Promise<unknown>) =>
              target.$transaction(() => work(prisma))
          : key === 'idempotency_keys'
            ? keys
            : Reflect.get(
                [
                  'access_grants',
                  'platform_grant_revocations',
                  'profiles',
                ].includes(key)
                  ? stored
                  : target,
                key,
              ),
    });
    const elevations = {
      decide: () => Promise.resolve({ elevated: session.steppedUp }),
    };
    const runtime = {
      context: {},
      purposeElevation: new PurposeElevationVerifier({
        bindings: {
          active: () =>
            Promise.resolve([
              { providerFactorId: 'factor-1', factorVersion: 1 },
            ] as never),
        },
        elevations: elevations as never,
        platformOperator: () => Promise.resolve(true),
      }),
    };
    @Global()
    @Module({
      providers: [{ provide: WEB_CEREMONIES_RUNTIME, useValue: runtime }],
      exports: [WEB_CEREMONIES_RUNTIME],
    })
    class CeremoniesModule {}
    const module = await Test.createTestingModule({
      imports: [CeremoniesModule, RedirectAllowlistLifecycleModule],
      providers: [{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(OPERATOR_ROSTER_SOURCE)
      .useValue({ current: () => Promise.resolve(roster) })
      .overrideProvider(OPERATOR_ROSTER_MARK)
      .useValue(memoryRosterMark())
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            user: object;
            __bff: boolean;
          }>();
          req.user = {
            sub: session.user,
            actorSub: session.actor,
            sessionId: 'session-1',
          };
          req.__bff = session.bff;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalInterceptors(new IdempotencyInterceptor(prisma));
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const writes = () => db.calls.filter((call) => call.op === 'create');
  const draftOnce = async (): Promise<string> => {
    const res = await http().post(`${BASE}/drafts`).send(body).expect(201);
    return `${BASE}/drafts/${(res.body as { id: string }).id}/publish`;
  };
  const codeOf = (res: request.Response) =>
    (res.body as { error: { code: string } }).error.code;

  it('AC-001 one operator drafts, a second publishes, and it reads back', async () => {
    const url = await draftOnce();
    const self = await http().post(url).send(publication).expect(403);
    expect(codeOf(self)).toBe('SECURITY.VERSION.SELF_APPROVAL');
    session.user = APPROVER;
    await http().post(url).send(publication).expect(201);
    for (const list of ['drafts', 'versions']) {
      const page = await http()
        .get(`${BASE}/${list}?surface=portal`)
        .expect(200);
      expect((page.body as { data: unknown[] }).data).toHaveLength(1);
    }
    const current = await http()
      .get(`${BASE}/in-force?surface=portal`)
      .expect(200);
    expect(current.body).toEqual({ available: true, origins: body.origins });
  });

  it.each<[string, () => void]>([
    ['an account with no grant', () => (session.user = NOBODY)],
    [
      'a school-bound account holding a grant row',
      () => {
        const profile = grants.profiles.rows.find((p) => p.id === DRAFTER);
        Object.assign(profile as object, { tenant_id: 'tenant-1' });
      },
    ],
    ['an impersonated session', () => (session.actor = APPROVER)],
  ])('AC-002 refuses %s', async (_name, arrange) => {
    arrange();
    await http().post(`${BASE}/drafts`).send(body).expect(403);
    await http().get(`${BASE}/drafts?surface=portal`).expect(403);
    await http().get(`${BASE}/versions?surface=portal`).expect(403);
    await http().get(`${BASE}/in-force?surface=portal`).expect(403);
    expect(writes()).toEqual([]);
  });

  it('AC-002 refuses a live operator the roster does not name for the duty', async () => {
    roster = signedRoster({
      [DRAFTER]: [DRAFT_DUTY],
      [APPROVER]: [DRAFT_DUTY],
    });
    const url = await draftOnce();
    const writesOfOneDraft = writes().length;
    session.user = APPROVER;
    const res = await http().post(url).send(publication).expect(403);
    expect(codeOf(res)).toBe('SECURITY.VERSION.OPERATOR_REQUIRED');
    expect(writes()).toHaveLength(writesOfOneDraft);
  });

  it('AC-002 refuses a draft by a live operator named only to publish', async () => {
    roster = signedRoster({ [DRAFTER]: [PUBLISH_DUTY] });
    await http().post(`${BASE}/drafts`).send(body).expect(403);
    expect(writes()).toEqual([]);
  });

  it('AC-002 refuses both writes and every read with no verified roster', async () => {
    roster = null;
    await http().post(`${BASE}/drafts`).send(body).expect(403);
    await http()
      .post(`${BASE}/drafts/${INTENT}/publish`)
      .send(publication)
      .expect(403);
    await http().get(`${BASE}/drafts?surface=portal`).expect(403);
    await http().get(`${BASE}/versions?surface=portal`).expect(403);
    await http().get(`${BASE}/in-force?surface=portal`).expect(403);
    expect(writes()).toEqual([]);
  });

  describe('J199 ruling 2: a read needs one roster duty as well as the live grant', () => {
    /** A rostered operator drafts once, which records the roster mark; then the reader is set. */
    const recordMarkAs = async (person: string): Promise<void> => {
      session.user = person;
      await http().post(`${BASE}/drafts`).send(body).expect(201);
    };
    const readAllAs = async (person: string, status: number): Promise<void> => {
      session.user = person;
      for (const list of ['drafts', 'versions', 'in-force']) {
        await http().get(`${BASE}/${list}?surface=portal`).expect(status);
      }
    };

    it('refuses all three reads to a live operator named for neither duty', async () => {
      roster = signedRoster({ [APPROVER]: [DRAFT_DUTY, PUBLISH_DUTY] });
      await recordMarkAs(APPROVER);
      await readAllAs(DRAFTER, 403);
    });

    it('admits all three reads to a live operator named for the draft duty only', async () => {
      roster = signedRoster({
        [APPROVER]: [DRAFT_DUTY, PUBLISH_DUTY],
        [DRAFTER]: [DRAFT_DUTY],
      });
      await recordMarkAs(APPROVER);
      await readAllAs(DRAFTER, 200);
    });

    it('admits all three reads to a live operator named for the publish duty only', async () => {
      roster = signedRoster({
        [APPROVER]: [DRAFT_DUTY, PUBLISH_DUTY],
        [DRAFTER]: [PUBLISH_DUTY],
      });
      await recordMarkAs(APPROVER);
      await readAllAs(DRAFTER, 200);
    });

    it('refuses a read to a rostered duty holder with no live grant', async () => {
      roster = signedRoster({
        [APPROVER]: [DRAFT_DUTY, PUBLISH_DUTY],
        [NOBODY]: [DRAFT_DUTY],
      });
      await recordMarkAs(APPROVER);
      await readAllAs(NOBODY, 403);
    });
  });

  it('AC-003 refuses a write without a live step-up', async () => {
    session.steppedUp = false;
    const res = await http().post(`${BASE}/drafts`).send(body).expect(403);
    expect(codeOf(res)).toBe('AUTH.ELEVATION.REQUIRED');
    await http()
      .post(`${BASE}/drafts/${INTENT}/publish`)
      .send(publication)
      .expect(403);
    expect(writes()).toEqual([]);
  });

  it('AC-003 refuses a Bearer-channel write', async () => {
    session.bff = false;
    await http().post(`${BASE}/drafts`).send(body).expect(401);
    expect(writes()).toEqual([]);
  });

  const END = {
    intent_id: '70000000-0000-4000-8000-00000000000b',
    reason: 'domain retired',
    surface: 'portal',
    origin: 'https://a.example.org',
  };
  const publishedOnce = async (): Promise<void> => {
    const url = await draftOnce();
    session.user = APPROVER;
    await http().post(url).send(publication).expect(201);
    session.user = DRAFTER;
  };
  const end = (key = 'end-key') =>
    http().post(`${BASE}/endings`).set('Idempotency-Key', key).send(END);

  it('b0101 either operator ends an origin; it leaves the list in force', async () => {
    await publishedOnce();
    session.user = APPROVER;
    await end().expect(201);
    const current = await http()
      .get(`${BASE}/in-force?surface=portal`)
      .expect(200);
    expect(current.body).toEqual({ available: true, origins: [] });
  });

  it.each<[string, () => void]>([
    ['an account with no grant', () => (session.user = NOBODY)],
    [
      'a school-bound account holding a grant row',
      () => {
        const profile = grants.profiles.rows.find((p) => p.id === DRAFTER);
        Object.assign(profile as object, { tenant_id: 'tenant-1' });
      },
    ],
    ['an impersonated session', () => (session.actor = APPROVER)],
    ['a session with no step-up', () => (session.steppedUp = false)],
    ['a proof the writer cannot read again', () => (db.elevated = false)],
  ])('b0101 refuses an ending by %s', async (_name, arrange) => {
    await publishedOnce();
    const before = writes().length;
    arrange();
    await end().expect(403);
    expect(writes()).toHaveLength(before);
  });

  it.each<[string, () => void]>([
    ['the second factor is gone', () => (db.elevated = false)],
    ['the roster no longer names the person', () => (roster = null)],
    [
      'the grant ended',
      () => {
        const profile = grants.profiles.rows.find((p) => p.id === DRAFTER);
        Object.assign(profile as object, { tenant_id: 'tenant-1' });
      },
    ],
  ])('b0101 withholds a stored ending once %s', async (_name, lose) => {
    await publishedOnce();
    const first = await end().expect(201);
    const before = writes().length;
    const again = await end().expect(201);
    expect(again.body).toEqual(first.body);
    lose();
    const refused = await end().expect(403);
    expect(refused.body).not.toHaveProperty('origin');
    expect(writes()).toHaveLength(before);
  });

  it.each([
    { ...body, surface: 'intranet' },
    { ...body, origins: 'https://a.example.org' },
    { ...body, origins: [1] },
    { ...body, intent_id: 'once' },
    { ...body, reason: ' ' },
    { ...body, approved_by: APPROVER },
  ])('refuses malformed draft %#', async (malformed) => {
    await http().post(`${BASE}/drafts`).send(malformed).expect(400);
    expect(writes()).toEqual([]);
  });

  it.each([
    `${BASE}/drafts`,
    `${BASE}/versions?surface=portal&limit=101`,
    `${BASE}/in-force?surface=other`,
  ])('refuses the query %s', async (url) => {
    await http().get(url).expect(400);
  });
});
