import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import { PrincipalAccessController } from './principal-access.controller';
import {
  PrismaShapedGrantStore,
  accessPrisma,
  grantRow,
} from './principal-access-shape.spec-helper';
import { PrincipalCapabilitiesService } from './principal-capabilities.service';
import {
  ADMIN,
  HOUR,
  SCHOOL_A,
  TEACHER,
  actor,
} from './principal-capabilities.spec-helper';
import { type GrantStore } from './principal-grant.store';

/**
 * INV-CONTRACT-023: permission check, composer options, custom-role compose
 * and exit-fence scheduling publish what PrincipalAccessAdminService returns,
 * over rows shaped like their Prisma models.
 */
let mockStore: GrantStore | undefined;
jest.mock('./principal-grant.store', () => ({
  ...jest.requireActual<object>('./principal-grant.store'),
  createPrismaGrantStore: () => mockStore,
}));
jest.mock('./session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn(async () => ({ count: 1 })),
}));

const ADMIN_OPERATIONS = [
  'access.grant.issue',
  'access.grant.read',
  'access.exit.fence',
  'access.custom_role.compose',
];

function harness() {
  const store = new PrismaShapedGrantStore([
    grantRow({ operations: ADMIN_OPERATIONS, delegable: true }),
    grantRow({ principal_id: TEACHER, operations: ['access.grant.read'] }),
  ]);
  mockStore = store;
  const prisma = accessPrisma(store);
  const grants = new PrincipalCapabilitiesService(prisma as never, {
    channel: 'test',
    notifyGrantIssued: jest.fn(async () => undefined),
  });
  return new PrincipalAccessAdminService(prisma as never, grants);
}

describe('INV-CONTRACT-023 access administration responses match their published DTOs', () => {
  it('check (allowed and denied) and composer options', async () => {
    const admin = harness();
    const allowed = await admin.check(actor(), {
      operation_id: 'access.grant.read',
      organization_id: SCHOOL_A,
    } as never);
    const denied = await admin.check(actor({ principalId: TEACHER }), {
      operation_id: 'access.exit.fence',
      organization_id: SCHOOL_A,
    } as never);
    const options = await admin.composerOptions(actor(), SCHOOL_A);
    expect([allowed.allowed, denied.allowed]).toEqual([true, false]);
    expect(options.operations.length).toBeGreaterThan(0);
    const mismatches = [
      ...[allowed, denied].flatMap((body) =>
        routeResponseMismatches(PrincipalAccessController, 'check', body),
      ),
      ...routeResponseMismatches(
        PrincipalAccessController,
        'composerOptions',
        options,
      ),
    ];
    expect(mismatches).toEqual([]);
  });

  it('compose and its replay; exit fences not yet due, replayed and due', async () => {
    const admin = harness();
    const composeDto = {
      organization_id: SCHOOL_A,
      name: 'Exam readers',
      components: [
        {
          operations: ['access.grant.read'],
          purposes: [],
          forbidden_purposes: [],
        },
      ],
      intent_id: '80000000-0000-4000-8000-000000000001',
    };
    const composed = await admin.compose(actor(), composeDto as never);
    const composeReplay = await admin.compose(actor(), composeDto as never);
    const later = {
      principal_id: TEACHER,
      organization_id: SCHOOL_A,
      effective_at: new Date(Date.now() + 24 * HOUR).toISOString(),
      intent_id: '80000000-0000-4000-8000-000000000002',
    };
    const scheduled = await admin.scheduleExit(actor(), later as never);
    const scheduleReplay = await admin.scheduleExit(actor(), later as never);
    const due = await admin.scheduleExit(actor(), {
      ...later,
      effective_at: new Date(Date.now() - HOUR).toISOString(),
      intent_id: '80000000-0000-4000-8000-000000000003',
    } as never);
    expect(composeReplay.id).toBe(composed.id);
    expect([scheduled.due, scheduleReplay.fence.id, due.due]).toEqual([
      false,
      scheduled.fence.id,
      true,
    ]);
    expect(Object.keys(due.items).length).toBeGreaterThan(0);
    expect(scheduled.fence.created_by).toBe(ADMIN);
    const mismatches = [
      ...[composed, composeReplay].flatMap((body) =>
        routeResponseMismatches(PrincipalAccessController, 'compose', body),
      ),
      ...[scheduled, scheduleReplay, due].flatMap((body) =>
        routeResponseMismatches(
          PrincipalAccessController,
          'scheduleExit',
          body,
        ),
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
