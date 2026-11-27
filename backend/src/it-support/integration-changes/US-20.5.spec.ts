/**
 * US-20.5 (BP-ICT-INTEGRATION-ADMIN-AC-001): "Ordinary helpdesk access cannot
 * change provider credentials or activate a service; stale account/environment
 * and missing reviewer evidence refuse the configuration effect."
 * Written, not run (owner order 2026-11-10).
 */
import {
  ICT_SUPPORT_CAPABILITIES,
  type IctGrantRow,
} from '../../common/capabilities/ict-support.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import { IctAdminCapabilityGuard } from '../services/ict-admin-capability.guard';
import {
  ADMIN_A,
  S1,
  TENANT,
  codeOf,
  grantSource,
  httpContext,
  reflector,
} from '../services/ict-admin.test-support';
import { IctReleaseAuthorityGuard } from '../services/ict-release-authority.guard';
import { IctIntegrationChangesController } from './ict-integration-changes.controller';

const ROUTES = ['list', 'propose', 'review', 'apply'] as const;
const REQUIRED: Record<(typeof ROUTES)[number], string> = {
  list: 'ict.integration.review',
  propose: 'ict.integration.propose',
  review: 'ict.integration.review',
  apply: 'ict.integration.apply',
};

function check(route: (typeof ROUTES)[number], grants: IctGrantRow[]) {
  const guard = new IctAdminCapabilityGuard(reflector(), grantSource(grants));
  const request = { user: { tenant_id: TENANT, sub: ADMIN_A } };
  return codeOf(
    guard.canActivate(
      httpContext(IctIntegrationChangesController, route, request),
    ),
  );
}

describe('US-20.5 Apply an approved integration configuration change only under exact authority', () => {
  const helpdesk: IctGrantRow[] = ICT_SUPPORT_CAPABILITIES.map(
    (capability) => ({ capability, organization_id: S1 }),
  );

  it.each(ROUTES)(
    'Given only the full helpdesk capability set, the %s route is refused',
    async (route) => {
      expect(await check(route, helpdesk)).toBe(
        ErrorCode.OPERATION_NOT_PERMITTED,
      );
    },
  );

  it.each(ROUTES)(
    'Wildcards, role labels and excluded authorities never open the %s route',
    async (route) => {
      const grants: IctGrantRow[] = [
        '*',
        'ict.*',
        'ict.integration.*',
        'TECHNICIAN',
        'ADMIN',
        'provider.activate',
        'secret.inspect',
      ].map((capability) => ({ capability, organization_id: S1 }));
      expect(await check(route, grants)).toBe(
        ErrorCode.OPERATION_NOT_PERMITTED,
      );
    },
  );

  it.each(ROUTES)(
    'The separate triple is not interchangeable on the %s route',
    async (route) => {
      const others = [
        'ict.integration.propose',
        'ict.integration.review',
        'ict.integration.apply',
      ]
        .filter((c) => c !== REQUIRED[route])
        .map((capability) => ({ capability, organization_id: S1 }));
      expect(await check(route, others)).toBe(
        ErrorCode.OPERATION_NOT_PERMITTED,
      );
      expect(
        await check(route, [
          { capability: REQUIRED[route], organization_id: S1 },
        ]),
      ).toBe('no-error');
    },
  );

  it.each(ROUTES)(
    'The %s route carries the release-authority marker and is disabled for the first school',
    (route) => {
      const guard = new IctReleaseAuthorityGuard(reflector());
      let body: { code?: string; statusCode?: number } | undefined;
      try {
        guard.canActivate(
          httpContext(IctIntegrationChangesController, route, {}),
        );
      } catch (error) {
        body = (error as { getResponse: () => typeof body }).getResponse();
      }
      expect(body).toMatchObject({
        statusCode: 404,
        code: 'RELEASE.OPERATION.DISABLED',
      });
    },
  );

  it('No provider credential field is accepted or returned by any integration DTO', async () => {
    const dto = await import('./ict-integration-changes.dto');
    const classes = [
      dto.IctIntegrationChangeProposeDto,
      dto.IctIntegrationChangeReviewDto,
      dto.IctIntegrationChangeApplyDto,
      dto.IctIntegrationChangeResponseDto,
    ];
    const properties = classes.flatMap(
      (cls) =>
        (Reflect.getMetadata(
          'swagger/apiModelPropertiesArray',
          cls.prototype,
        ) as string[] | undefined) ?? [],
    );
    expect(properties.length).toBeGreaterThan(10);
    expect(properties.join(',')).not.toMatch(
      /secret|password|credential|api_key|private_key/i,
    );
  });
});
