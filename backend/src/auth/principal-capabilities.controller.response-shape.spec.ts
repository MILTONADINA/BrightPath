import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import {
  PrismaShapedGrantStore,
  accessPrisma,
  grantRow,
} from './principal-access-shape.spec-helper';
import { PrincipalCapabilitiesController } from './principal-capabilities.controller';
import { PrincipalCapabilitiesService } from './principal-capabilities.service';
import {
  SCHOOL_A,
  TEACHER,
  actor,
  issueDto,
} from './principal-capabilities.spec-helper';
import { type GrantStore } from './principal-grant.store';

/**
 * INV-CONTRACT-023: delegable set, grant issue, grant list and delivery facts
 * publish what the services return over whole `access_grants` and
 * `access_grant_deliveries` rows. Revocation, reinstatement and narrowing
 * answer 201 for a transition and publish no type yet, so they are not here.
 */
let mockStore: GrantStore | undefined;
jest.mock('./principal-grant.store', () => ({
  ...jest.requireActual<object>('./principal-grant.store'),
  createPrismaGrantStore: () => mockStore,
}));

describe('INV-CONTRACT-023 access grant responses match their published DTOs', () => {
  it('delegable sets, issue (sent, failed, replayed), list pages and deliveries', async () => {
    const store = new PrismaShapedGrantStore([
      grantRow({
        operations: [
          'access.grant.issue',
          'access.grant.read',
          'access.exit.fence',
        ],
        delegable: true,
      }),
      grantRow({
        principal_id: TEACHER,
        operations: ['access.grant.read'],
        purposes: ['EXAMS'],
        effective_to: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
        role: 'TEACHER',
      } as never),
    ]);
    mockStore = store;
    const prisma = accessPrisma(store);
    const notify = jest.fn(async () => undefined);
    const service = new PrincipalCapabilitiesService(prisma as never, {
      channel: 'test',
      notifyGrantIssued: notify,
    });
    const delegable = await service.delegableSet(actor(), 'SCHOOL', SCHOOL_A);
    const none = await service.delegableSet(
      actor({ principalId: TEACHER }),
      'SCHOOL',
      SCHOOL_A,
    );
    expect([delegable.canIssue, none.canIssue]).toEqual([true, false]);
    const dto = issueDto({
      grantor_authority_stamp: delegable.authorityStamp,
    });
    const issued = await service.issue(actor(), dto);
    const replayed = await service.issue(actor(), dto);
    notify.mockRejectedValueOnce(new Error('PROVIDER_DOWN'));
    const failed = await service.issue(
      actor(),
      issueDto({
        grantor_authority_stamp: (
          await service.delegableSet(actor(), 'SCHOOL', SCHOOL_A)
        ).authorityStamp,
        operations: ['access.exit.fence'],
      }),
    );
    expect([
      issued.delivery?.state,
      replayed.delivery,
      failed.delivery?.state,
    ]).toEqual(['SENT', null, 'FAILED']);
    const admin = new PrincipalAccessAdminService(prisma as never, service);
    const page = await admin.list(actor(), {
      organization_id: SCHOOL_A,
      limit: 1,
    } as never);
    const all = await admin.list(actor(), {
      organization_id: SCHOOL_A,
    } as never);
    expect(page.next_cursor).not.toBeNull();
    expect(all.next_cursor).toBeNull();
    const deliveries = await admin.deliveries(actor(), failed.grant.id);
    expect(deliveries.deliveries).toHaveLength(1);
    const mismatches = [
      ...[delegable, none].flatMap((body) =>
        routeResponseMismatches(
          PrincipalCapabilitiesController,
          'delegable',
          body,
        ),
      ),
      ...[issued, replayed, failed].flatMap((body) =>
        routeResponseMismatches(PrincipalCapabilitiesController, 'issue', body),
      ),
      ...[page, all].flatMap((body) =>
        routeResponseMismatches(PrincipalCapabilitiesController, 'list', body),
      ),
      ...routeResponseMismatches(
        PrincipalCapabilitiesController,
        'deliveries',
        deliveries,
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
