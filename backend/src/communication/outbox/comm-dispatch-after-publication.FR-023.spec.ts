import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SupabaseGuard } from '../../auth/supabase.guard';
import * as holding from '../../auth/role-grants/school-capability-holding.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { COMM_CAPABILITY_GRANTS } from './comm-capability-grants';
import { CommDispatchAcceptController } from './comm-dispatch-accept.controller';
import { CommDispatchAcceptService } from './comm-dispatch-accept.service';
import { CommDispatchCapabilityGuard } from './comm-dispatch-capability.guard';
import { CommDispatchLiveAuthority } from './comm-dispatch-live-authority';
import { currentDispatchAuthority } from './comm-dispatch-effect-authority.helper';
import { StoredCommCapabilityGrants } from './comm-stored-grants';
import {
  AUTHOR,
  REQUEST,
  referenceFixture,
} from './comm-dispatch-reference.spec-helper';
import {
  ACTOR,
  SCHOOL,
  TENANT,
  USER_A,
  type Row,
} from './comm-outbox-fake.spec-helper';

/**
 * features/feature-09, "Send after publication": one holder of the stored
 * communication.dispatch grant sends what another person drafted. The route, the
 * capability guard, the service and the stored grant reader are the real ones.
 *
 * NOT an admission proof: on this head StoredCommCapabilityGrants passes no
 * session factor and communication.dispatch needs one, so `factor()` supplies
 * only that argument to the real reader. SupabaseGuard supplies the session.
 */
const SIBLING = '22222222-2222-4222-8222-2222222222ff';

type Fixture = Awaited<ReturnType<typeof referenceFixture>>;
type Grant = {
  organization_id: string;
  principal_id: string;
  role: string | null;
  operations: string[];
};

const holder = (principal_id: string, school = SCHOOL): Grant[] => [
  {
    organization_id: school,
    principal_id,
    role: 'teacher',
    operations: [],
  },
  {
    organization_id: school,
    principal_id,
    role: null,
    operations: ['communication.dispatch'],
  },
];

/** The four tables the stored reader reads, over the fixture's Prisma double. */
function storeGrants(f: Fixture, grants: Grant[]): void {
  type Where = {
    organization_id: string;
    principal_id: string;
    role?: unknown;
  };
  Object.assign(f.prisma, {
    organizations: { findFirst: () => Promise.resolve({ id: SCHOOL }) },
    profiles: {
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
    },
    access_grants: {
      findMany: ({ where }: { where: Where }) =>
        Promise.resolve(
          grants
            .filter(
              (g) =>
                g.organization_id === where.organization_id &&
                g.principal_id === where.principal_id &&
                (where.role ? g.role !== null : true),
            )
            .map((g, i) => ({
              ...g,
              id: `grant-${i}`,
              mfa_condition: 'REQUIRED',
            })),
        ),
    },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
  });
}

function factor(): jest.SpyInstance {
  const real = holding.holdsCapability;
  return jest
    .spyOn(holding, 'holdsCapability')
    .mockImplementation((t, o, c, p, now, tx) =>
      real(t, o, c, p, now, tx, true),
    );
}

async function app(f: Fixture, user: Row): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    controllers: [CommDispatchAcceptController],
    providers: [
      CommDispatchAcceptService,
      CommDispatchCapabilityGuard,
      CommDispatchLiveAuthority,
      { provide: PrismaService, useValue: f.prisma },
      { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: {
        switchToHttp: () => { getRequest: () => Row };
      }) => {
        context.switchToHttp().getRequest().user = user;
        return true;
      },
    })
    .compile();
  const nest = moduleRef.createNestApplication<INestApplication<App>>();
  nest.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await nest.init();
  return nest;
}

/** ACTOR published and is not in the conversation; AUTHOR drafted and wrote. */
async function published(grants: Grant[]): Promise<Fixture> {
  const f = await referenceFixture();
  f.definitions[0].published_by = ACTOR;
  f.participants.splice(
    f.participants.findIndex((p) => p.user_id === ACTOR),
    1,
  );
  storeGrants(f, grants);
  return f;
}

async function send(f: Fixture, sub: string, extra: Row = {}) {
  const nest = await app(f, { sub, tenant_id: TENANT, ...extra });
  try {
    return await request(nest.getHttpServer())
      .post('/communication/dispatches')
      .set('Idempotency-Key', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeef9')
      .send(REQUEST);
  } finally {
    await nest.close();
  }
}

describe('send after a two-person publication (feature 09)', () => {
  beforeEach(() => {
    factor();
  });
  afterEach(() => jest.restoreAllMocks());

  it('lets the publisher send the drafter message without being a participant', async () => {
    const f = await published(holder(ACTOR));
    const response = await send(f, ACTOR);
    expect(response.status).toBe(202);
    expect(f.messages[0]).toMatchObject({ sender_principal_id: ACTOR });
    expect(f.outbox).toHaveLength(2);
  });

  it('refuses the only author of the content, though a grant holder', async () => {
    const f = await published(holder(AUTHOR));
    const response = await send(f, AUTHOR);
    expect(response.status).toBe(403);
    expect(f.outbox).toHaveLength(0);
  });

  it('refuses a message written by someone other than the drafter', async () => {
    const f = await published(holder(ACTOR));
    f.sources[0].sender_id = USER_A;
    expect((await send(f, ACTOR)).status).toBe(403);
    expect(f.outbox).toHaveLength(0);
  });

  it('refuses an unpublished audience', async () => {
    const f = await published(holder(ACTOR));
    f.definitions[0].published_by = null;
    expect((await send(f, ACTOR)).status).toBe(403);
    expect(f.outbox).toHaveLength(0);
  });

  it('refuses a holder of the grant at another school only', async () => {
    const f = await published(holder(ACTOR, SIBLING));
    expect((await send(f, ACTOR)).status).toBe(403);
    expect(f.outbox).toHaveLength(0);
  });

  it('refuses a person with no grant', async () => {
    const f = await published([]);
    expect((await send(f, ACTOR)).status).toBe(403);
    expect(f.outbox).toHaveLength(0);
  });

  it('refuses a support session', async () => {
    const f = await published(holder(ACTOR));
    const response = await send(f, ACTOR, {
      impersonationSessionId: 'support',
    });
    expect(response.status).toBe(403);
    expect(f.outbox).toHaveLength(0);
  });

  it('refuses when the drafter is restricted from sending in the conversation', async () => {
    const f = await published(holder(ACTOR));
    f.restrictions.push({
      tenant_id: TENANT,
      scope: 'conversation_send',
      subject_id: AUTHOR,
      conversation_id: f.definitions[0].conversation_id,
      starts_at: new Date(0),
      expires_at: new Date('2999-01-01T00:00:00Z'),
      report_id: 'report',
      step_id: 'step',
      message_id: null,
    });
    expect((await send(f, ACTOR)).status).toBe(403);
    expect(f.outbox).toHaveLength(0);
  });

  it('withholds the queued send when the recipient blocks the drafter', async () => {
    const f = await published(holder(ACTOR));
    await send(f, ACTOR);
    const row = f.outbox[0] as Parameters<typeof currentDispatchAuthority>[2];
    const prisma = f.db;
    const grants = new StoredCommCapabilityGrants(prisma);
    await expect(currentDispatchAuthority(prisma, grants, row)).resolves.toBe(
      true,
    );
    Object.assign(f.prisma, {
      comm_user_blocks: {
        findMany: () =>
          Promise.resolve([{ blocker_id: USER_A, blockee_id: AUTHOR }]),
      },
    });
    await expect(currentDispatchAuthority(prisma, grants, row)).resolves.toBe(
      false,
    );
  });
});
