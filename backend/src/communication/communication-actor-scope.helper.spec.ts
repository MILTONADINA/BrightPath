import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  communicationActorFromRequest,
  communicationActorWhere,
  communicationBroadcastActorWhere,
  communicationCreateOrganization,
  communicationOrganizationAuthorityWhere,
  communicationUserIdFromRequest,
  requireCommunicationActorAccess,
} from './communication-actor-scope.helper';

const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';
const scopedOrganization: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL_A, SCHOOL_B],
};
const tenantWideOrganization: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

describe('communication actor scope helpers', () => {
  describe('request authority', () => {
    it('prefers the authenticated subject and retains route-authorizing rows', () => {
      const authorizedRoleRows = [
        { role: 'principal', organization_id: SCHOOL_A },
      ];
      const request = {
        user: { sub: 'actor-a', userId: 'legacy-actor' },
        organizationScope: scopedOrganization,
        authorizedRoleRows,
      };

      expect(communicationUserIdFromRequest(request as never)).toBe('actor-a');
      expect(communicationActorFromRequest(request as never)).toEqual({
        userId: 'actor-a',
        organizationScope: scopedOrganization,
        authorizedRoleRows,
      });
    });

    it('supports the authenticated userId fallback without inventing role rows', () => {
      expect(
        communicationActorFromRequest({
          user: { userId: 'actor-fallback' },
          organizationScope: tenantWideOrganization,
        } as never),
      ).toEqual({
        userId: 'actor-fallback',
        organizationScope: tenantWideOrganization,
      });
    });

    it('rejects a request without an authenticated identity', () => {
      expect(() =>
        communicationUserIdFromRequest({ user: undefined } as never),
      ).toThrow(ForbiddenException);
    });

    it('rejects a request without guard-published organization scope', () => {
      expect(() =>
        communicationActorFromRequest({ user: { sub: 'actor-a' } } as never),
      ).toThrow('Communication actor scope is required');
    });
  });

  describe('resource predicates', () => {
    it('rejects a blank actor before constructing a communication predicate', () => {
      expect(() =>
        communicationActorWhere({
          userId: '',
          organizationScope: scopedOrganization,
        }),
      ).toThrow('Communication actor identity is required');
    });

    it('allows tenant-wide communications and restricts scoped actors to owned rows', () => {
      expect(
        communicationActorWhere({
          userId: 'owner-a',
          organizationScope: tenantWideOrganization,
        }),
      ).toEqual({});
      expect(
        communicationActorWhere({
          userId: 'sender-a',
          organizationScope: scopedOrganization,
        }),
      ).toEqual({ sender_id: 'sender-a' });
    });

    it('builds tenant-wide and school-scoped organization authority', () => {
      expect(
        communicationOrganizationAuthorityWhere(tenantWideOrganization),
      ).toEqual({});
      expect(
        communicationOrganizationAuthorityWhere(scopedOrganization),
      ).toEqual({
        organization_id: { in: [SCHOOL_A, SCHOOL_B] },
      });
    });

    it('builds tenant-wide and ownership-bound broadcast authority', () => {
      expect(
        communicationBroadcastActorWhere({
          userId: 'owner-a',
          organizationScope: tenantWideOrganization,
        }),
      ).toEqual({});
      expect(
        communicationBroadcastActorWhere({
          userId: 'sender-a',
          organizationScope: scopedOrganization,
        }),
      ).toEqual({
        organization_id: { in: [SCHOOL_A, SCHOOL_B] },
        initiated_by: 'sender-a',
      });
    });
  });

  describe('communication access', () => {
    it('loads a scoped actor-owned communication of the expected type', async () => {
      const row = { id: 'communication-a', type: 'announcement' };
      const findFirst = jest.fn().mockResolvedValue(row);

      await expect(
        requireCommunicationActorAccess(
          { communications: { findFirst } } as never,
          'tenant-a',
          'communication-a',
          {
            userId: 'sender-a',
            organizationScope: scopedOrganization,
          },
          'announcement',
        ),
      ).resolves.toBe(row);
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          id: 'communication-a',
          tenant_id: 'tenant-a',
          NOT: { status: 'deleted' },
          type: 'announcement',
          sender_id: 'sender-a',
        },
        select: { id: true, type: true },
      });
    });

    it('allows tenant-wide access without adding type or sender predicates', async () => {
      const row = { id: 'communication-a', type: 'message' };
      const findFirst = jest.fn().mockResolvedValue(row);

      await expect(
        requireCommunicationActorAccess(
          { communications: { findFirst } } as never,
          'tenant-a',
          'communication-a',
          {
            userId: 'owner-a',
            organizationScope: tenantWideOrganization,
          },
        ),
      ).resolves.toBe(row);
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          id: 'communication-a',
          tenant_id: 'tenant-a',
          NOT: { status: 'deleted' },
        },
        select: { id: true, type: true },
      });
    });

    it('does not disclose a communication outside actor authority', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);

      await expect(
        requireCommunicationActorAccess(
          { communications: { findFirst } } as never,
          'tenant-a',
          'communication-missing',
          {
            userId: 'sender-a',
            organizationScope: scopedOrganization,
          },
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('create organization', () => {
    it('rejects missing organization authority', () => {
      expect(() => communicationCreateOrganization(undefined)).toThrow(
        'Communication organization scope is required',
      );
    });

    it('maps explicit tenant-wide authority to a global organization', () => {
      expect(
        communicationCreateOrganization(tenantWideOrganization),
      ).toBeNull();
    });

    it('selects the sole authorized organization', () => {
      expect(
        communicationCreateOrganization({
          tenantWide: false,
          organizationIds: [SCHOOL_A],
        }),
      ).toBe(SCHOOL_A);
    });

    it('rejects an empty school scope', () => {
      expect(() =>
        communicationCreateOrganization({
          tenantWide: false,
          organizationIds: [],
        }),
      ).toThrow(ForbiddenException);
    });

    it('rejects an ambiguous multi-school create target', () => {
      expect(() => communicationCreateOrganization(scopedOrganization)).toThrow(
        BadRequestException,
      );
    });
  });
});
