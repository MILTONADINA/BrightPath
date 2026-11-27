import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { GradesRevisionController } from './grades-revision.controller';
import type { GradesRevisionDecisionService } from './grades-revision-decision.service';
import type { GradesRevisionService } from './grades-revision.service';

const TENANT = 'tenant-1';
const GRADE = '11111111-1111-4111-8111-111111111111';
const REVISION = '22222222-2222-4222-8222-222222222222';

function request(
  overrides: Partial<{
    tenantId: string | null;
    authorizedRoles: string[];
    userRoles: string[];
  }> = {},
): RoleScopedRequest {
  return {
    user: {
      tenant_id: 'tenantId' in overrides ? overrides.tenantId : TENANT,
      sub: 'user-1',
    },
    authorizedRoles: overrides.authorizedRoles,
    userRoles: overrides.userRoles ?? ['teacher'],
  } as unknown as RoleScopedRequest;
}

describe('GradesRevisionController', () => {
  let revisions: { requestRevision: jest.Mock; listRevisions: jest.Mock };
  let decisions: { decide: jest.Mock };
  let controller: GradesRevisionController;

  beforeEach(() => {
    revisions = {
      requestRevision: jest
        .fn()
        .mockResolvedValue({ id: REVISION, status: 'PENDING' }),
      listRevisions: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    };
    decisions = {
      decide: jest.fn().mockResolvedValue({ id: REVISION, status: 'APPROVED' }),
    };
    controller = new GradesRevisionController(
      revisions as unknown as GradesRevisionService,
      decisions as unknown as GradesRevisionDecisionService,
    );
  });

  describe('requestRevision', () => {
    const dto = { reason: 'marking error', new_score: 71 } as never;

    it('prefers the guard-authorized roles over the raw user roles', async () => {
      await expect(
        controller.requestRevision(
          GRADE,
          dto,
          request({ authorizedRoles: ['principal'] }),
        ),
      ).resolves.toEqual({ id: REVISION, status: 'PENDING' });
      expect(revisions.requestRevision).toHaveBeenCalledWith(
        GRADE,
        TENANT,
        dto,
        'user-1',
        ['principal'],
      );
    });

    it('falls back to the user roles when no authorized roles were resolved', async () => {
      await controller.requestRevision(
        GRADE,
        dto,
        request({ userRoles: ['teacher'] }),
      );
      expect(revisions.requestRevision).toHaveBeenCalledWith(
        GRADE,
        TENANT,
        dto,
        'user-1',
        ['teacher'],
      );
    });

    it('fails closed without a tenant', () => {
      expect(() =>
        controller.requestRevision(GRADE, dto, request({ tenantId: null })),
      ).toThrow(ForbiddenException);
      expect(revisions.requestRevision).not.toHaveBeenCalled();
    });
  });

  describe('listRevisions', () => {
    const query = { page: 1, limit: 20 } as never;

    it('forwards grade, tenant, actor and query', async () => {
      await expect(
        controller.listRevisions(GRADE, query, request()),
      ).resolves.toEqual({
        data: [],
        total: 0,
      });
      expect(revisions.listRevisions).toHaveBeenCalledWith(
        GRADE,
        TENANT,
        'user-1',
        query,
      );
    });

    it('fails closed without a tenant', () => {
      expect(() =>
        controller.listRevisions(GRADE, query, request({ tenantId: null })),
      ).toThrow(ForbiddenException);
      expect(revisions.listRevisions).not.toHaveBeenCalled();
    });
  });

  describe('decideRevision', () => {
    it('forwards only the decision value to the decision service', async () => {
      await expect(
        controller.decideRevision(
          GRADE,
          REVISION,
          { decision: 'APPROVED' } as never,
          request(),
        ),
      ).resolves.toEqual({ id: REVISION, status: 'APPROVED' });
      expect(decisions.decide).toHaveBeenCalledWith(
        GRADE,
        REVISION,
        TENANT,
        'user-1',
        'APPROVED',
      );
    });

    it('fails closed without a tenant', () => {
      expect(() =>
        controller.decideRevision(
          GRADE,
          REVISION,
          { decision: 'REJECTED' } as never,
          request({ tenantId: null }),
        ),
      ).toThrow(ForbiddenException);
      expect(decisions.decide).not.toHaveBeenCalled();
    });
  });
});
