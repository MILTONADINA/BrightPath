import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import { applyCallerCursorScope } from '../common/keyset-cursor-scope.helper';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { OnboardingOtpService } from './onboarding-otp.service';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

/**
 * INV-TENANCY-001: the onboarding-state reads state the session tenant. The
 * caller's own row with no tenant is the session's too (feature-37 FR-004.a).
 *
 * Only authentication is synthetic (it supplies the session). The controller,
 * both services and RolesGuard are real; the routes are @SkipRoles, and the
 * caller holds no role row. The store evaluates the WHERE the code sends, inside
 * the cursor scope PrismaService applies (API-PAGE-AC-002).
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const FOREIGN_TENANT = '20000000-0000-4000-8000-000000000001';
const USER = 'c0000000-0000-4000-8000-000000000001';
const OTHER_USER = 'c0000000-0000-4000-8000-000000000002';

const MINE_OLDEST = 'd0000000-0000-4000-8000-000000000001';
const MINE_NEWER = 'd0000000-0000-4000-8000-000000000002';
const NO_TENANT = 'd0000000-0000-4000-8000-000000000003';
const FOREIGN = 'd0000000-0000-4000-8000-000000000004';
const OTHER_USERS = 'd0000000-0000-4000-8000-000000000005';
const ABSENT = 'd0000000-0000-4000-8000-000000000099';

function state(
  id: string,
  userId: string,
  tenantId: string | null,
  persona: string,
  day: number,
): Row {
  return {
    id,
    user_id: userId,
    tenant_id: tenantId,
    persona,
    completed_at: null,
    created_at: new Date(Date.UTC(2026, 0, day)),
  };
}

// The rows that are not this session's are the NEWEST, so an unscoped
// "newest first" read returns them ahead of the session's own.
const OWN = [
  state(MINE_OLDEST, USER, TENANT, 'end_user', 1),
  state(MINE_NEWER, USER, TENANT, 'teacher', 2),
  state(NO_TENANT, USER, null, 'school_admin', 4),
];
const NOT_OWN = [
  state(FOREIGN, USER, FOREIGN_TENANT, 'group_admin', 5),
  state(OTHER_USERS, OTHER_USER, TENANT, 'end_user', 3),
];

let rows: Row[] = [];

const newestFirst = (a: Row, b: Row) =>
  (b.created_at as Date).getTime() - (a.created_at as Date).getTime() ||
  String(b.id).localeCompare(String(a.id));

interface ReadArgs {
  where: Row;
  take?: number;
  skip?: number;
  cursor?: { id: string };
}

// Like Prisma, the cursor row is positioned against the WHOLE table, not the
// filtered set; an id that names no row yields nothing.
function read({ where, take, skip = 0, cursor }: ReadArgs): Row[] {
  let ordered = [...rows].sort(newestFirst);
  if (cursor) {
    const at = ordered.findIndex((row) => row.id === cursor.id);
    ordered = at < 0 ? [] : ordered.slice(at);
  }
  return ordered
    .filter((row) => matches(row, where))
    .slice(skip, take === undefined ? undefined : skip + take);
}

const prisma = {
  onboarding_state: {
    findFirst: (args: ReadArgs) => Promise.resolve(read(args)[0] ?? null),
    findMany: (args: ReadArgs) => Promise.resolve(read(args)),
    count: (args: ReadArgs) => Promise.resolve(read(args).length),
  },
};

interface Page {
  data: { id: string }[];
  meta: { total: number; nextCursor: string | null };
}

describe('onboarding state reads state the session tenant (HTTP)', () => {
  let app: INestApplication;
  let session: { sub: string; tenant_id: string | null };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OnboardingController],
      providers: [
        OnboardingService,
        OnboardingOtpService,
        { provide: PrismaService, useValue: applyCallerCursorScope(prisma) },
        { provide: EmailService, useValue: {} },
        { provide: ConfigService, useValue: {} },
        { provide: RateLimitService, useValue: {} },
        { provide: SystemEmailCodeCustody, useValue: {} },
        { provide: RedirectAllowlistService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: unknown }>().user = session;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => {
    session = { sub: USER, tenant_id: TENANT };
    rows = [...OWN, ...NOT_OWN];
  });

  const get = (path: string) => request(app.getHttpServer()).get(path);
  /** API-PAGE-AC-002: the one refusal, returned so two answers can be compared. */
  const refused = async (path: string) => {
    const response = await get(path).expect(400);
    const body = response.body as { message: string };
    expect(body.message).toBe('Invalid pagination cursor');
    return body;
  };
  const page = async (path: string) => {
    const response = await get(path).expect(200);
    const body = response.body as Page;
    return { ids: body.data.map((row) => row.id), meta: body.meta };
  };

  describe.each(['/onboarding/state', '/onboarding/status'])('%s', (path) => {
    it("lists and counts the session tenant's rows and the caller's untenanted one", async () => {
      const result = await page(path);
      expect(result.ids).toEqual([NO_TENANT, MINE_NEWER, MINE_OLDEST]);
      expect(result.meta.total).toBe(3);
    });

    it('still continues from a cursor in the session tenant', async () => {
      const result = await page(`${path}?cursor=${MINE_NEWER}`);
      expect(result.ids).toEqual([MINE_OLDEST]);
      expect(result.meta.total).toBe(3);
    });

    it.each([
      ['a foreign-tenant row', FOREIGN],
      ["another user's row", OTHER_USERS],
    ])('refuses a cursor naming %s like an absent id', async (_label, id) => {
      const absent = await refused(`${path}?cursor=${ABSENT}`);
      expect(await refused(`${path}?cursor=${id}`)).toEqual(absent);
    });

    it('refuses any cursor from a session with no tenant', async () => {
      session = { sub: USER, tenant_id: null };
      await refused(`${path}?cursor=${MINE_NEWER}`);
    });

    it('lists nothing for a session with no tenant', async () => {
      session = { sub: USER, tenant_id: null };
      const result = await page(path);
      expect(result.ids).toEqual([]);
      expect(result.meta).toMatchObject({ total: 0, nextCursor: null });
    });
  });

  describe('/onboarding/incomplete-state', () => {
    const path = '/onboarding/incomplete-state';

    it("returns the caller's newest incomplete row, untenanted included", async () => {
      const response = await get(path).expect(200);
      expect((response.body as { id: string }).id).toBe(NO_TENANT);
    });

    it("answers the same with only foreign and another user's rows as with none", async () => {
      rows = [];
      const none = await get(path).expect(200);
      rows = [...NOT_OWN];
      const others = await get(path).expect(200);
      expect(others.text).toBe(none.text);
      expect(others.text).toBe('');
    });

    it('returns nothing for a session with no tenant', async () => {
      session = { sub: USER, tenant_id: null };
      const response = await get(path).expect(200);
      expect(response.text).toBe('');
    });
  });
});
