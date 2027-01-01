import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PAST,
  PERSON,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { verifyOperatorRoster } from '../auth/role-grants/authority-operator-roster.helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import {
  memoryRosterMark,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  AuditDisclosureGuard,
  AuditDisclosureRoute,
} from './audit-disclosure.guard';
import { AuditModule } from './audit.module';

/**
 * Feature 78 FR-001: a platform audit read is admitted by the signed roster
 * duty plus the live operator grant and a second factor, through the real
 * disclosure guard and the real module binding. The roster files and the
 * database are the fixtures'.
 */
@Controller('probe/platform-audit')
@UseGuards(SupabaseGuard)
class ProbeController {
  @Get()
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({ route: 'GET /probe', scope: 'platform' })
  read() {
    return { read: true };
  }
}

const DUTY = 'audit.platform.read';
let app: INestApplication | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

interface Arrange {
  duty?: string;
  rostered?: boolean;
  operatorGrant?: boolean;
  secondFactor?: boolean;
  user?: Row;
}

async function read(arrange: Arrange = {}) {
  const made: GrantWorld = grantWorld();
  made.rows('profiles')[0].tenant_id = null;
  if (arrange.operatorGrant !== false)
    made.grant({
      role: 'platform_operator',
      scope_kind: 'PLATFORM',
      tenant_id: null,
      organization_id: null,
      effective_from: PAST,
    });
  made.db.$queryRaw = () =>
    Promise.resolve(
      arrange.secondFactor === false
        ? []
        : [
            {
              factor_id: 'f-1',
              elevated_at: new Date(),
              principal_epoch: 0,
            },
          ],
    );
  const now = Date.now();
  const source = rosterFixture({
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 3_600_000),
    rawEntries: [
      {
        person_id: arrange.rostered === false ? 'someone-else' : PERSON,
        capabilities: [arrange.duty ?? DUTY],
        effective_from: new Date(now - 60_000).toISOString(),
        expires_at: new Date(now + 3_600_000).toISOString(),
        revoked: false,
      },
    ],
  });
  const marks = memoryRosterMark();
  const verified = verifyOperatorRoster(source.current(), new Date());
  if (!verified) throw new Error('the fixture roster must verify');
  await marks.raise(verified, {} as never);
  app = await moduleOver(
    made,
    [
      {
        module: class Probe {},
        imports: [AuditModule],
        controllers: [ProbeController],
      },
    ],
    { tenant_id: undefined, sessionId: 'session-1', ...arrange.user },
    [
      [OPERATOR_ROSTER_SOURCE, source],
      [OPERATOR_ROSTER_MARK, marks],
    ],
  );
  const res = await request(app.getHttpServer()).get('/probe/platform-audit');
  return { res, made };
}

describe('feature 78 FR-001 platform audit read by roster duty', () => {
  it('admits the rostered operator and records the read', async () => {
    const { res, made } = await read();
    expect(res.status).toBe(200);
    expect(made.rows('audit_disclosure_receipts')).toHaveLength(1);
  });

  it.each<[string, Arrange]>([
    ['another duty', { duty: 'observability.slo.read' }],
    ['a person the roster does not name', { rostered: false }],
    ['no live operator grant', { operatorGrant: false }],
    ['a support session', { user: { impersonationSessionId: 'i-1' } }],
  ])('refuses %s, whatever the role', async (_name, arrange) => {
    const { res } = await read(arrange);
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'AUDIT.EXPORT.NOT_AUTHORIZED' });
  });

  it('demands the second factor', async () => {
    const { res } = await read({ secondFactor: false });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
  });
});
