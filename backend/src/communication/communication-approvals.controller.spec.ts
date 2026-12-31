import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { CommunicationApprovalsController } from './communication-approvals.controller';
import { CommunicationApprovalsService } from './communication-approvals.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ApprovalDecision } from './dto/comm-approval.dto';
import { seededCommCapabilityProviders } from './comm-seeded-grants.spec-helper';

const TENANT = '00000000-0000-4000-8000-000000000001';
const USER = '00000000-0000-4000-8000-000000000002';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const TEMPLATE = '00000000-0000-4000-8000-000000000101';
const scope = { tenantWide: false, organizationIds: [SCHOOL_A] };
const roleRows = [{ role: 'principal', organization_id: SCHOOL_A }];

const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: TENANT, sub: USER },
    organizationScope: scope,
    authorizedRoleRows: roleRows,
    authorizedRoles: ['principal'],
    userRoles: ['principal'],
    ...over,
  }) as unknown as Request & import('../auth/roles.guard').RoleScopedRequest;

describe('CommunicationApprovalsController', () => {
  let controller: CommunicationApprovalsController;
  let service: jest.Mocked<CommunicationApprovalsService>;
  let audit: { log: jest.Mock };

  beforeEach(async () => {
    service = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'a-1' }),
      review: jest.fn().mockResolvedValue({ id: 'a-1' }),
    } as unknown as jest.Mocked<CommunicationApprovalsService>;
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationApprovalsController],
      providers: [
        { provide: CommunicationApprovalsService, useValue: service },
        { provide: AuditService, useValue: audit },
        ...seededCommCapabilityProviders(TENANT, USER, [
          'communication.message.send',
          'communication.broadcast.send',
        ]),
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationApprovalsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('threads the route-authorizing school scope into the list', async () => {
    const query = { status: 'pending' } as never;
    await controller.list(req(), query);

    expect(service.list).toHaveBeenCalledWith(TENANT, scope, query);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        resourceType: 'MessageApproval',
      }),
    );
  });

  it('creates with the authenticated identity and route scope', async () => {
    const dto = { messageId: TEMPLATE, reviewerRole: 'principal' };
    await controller.create(dto, req());

    expect(service.create).toHaveBeenCalledWith(
      TENANT,
      {
        userId: USER,
        organizationScope: scope,
        authorizedRoleRows: roleRows,
        authorizedRoles: ['principal'],
      },
      dto,
    );
  });

  it('reviews with effective route roles paired to their role rows', async () => {
    const request = req({ userRoles: ['owner'] });
    const dto = { status: ApprovalDecision.APPROVED };
    await controller.review(TEMPLATE, dto, request);

    expect(service.review).toHaveBeenCalledWith(
      TENANT,
      TEMPLATE,
      {
        userId: USER,
        organizationScope: scope,
        authorizedRoleRows: roleRows,
        authorizedRoles: ['principal'],
      },
      dto,
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: TEMPLATE,
        changes: { scope: 'approved' },
      }),
    );
  });

  it('fails closed when RolesGuard did not publish organization authority', () => {
    expect(() =>
      controller.list(
        req({ organizationScope: undefined, authorizedRoleRows: undefined }),
        {} as never,
      ),
    ).toThrow(ForbiddenException);
    expect(service.list).not.toHaveBeenCalled();
  });

  it('fails closed when the authenticated reviewer identity is absent', () => {
    expect(() =>
      controller.review(
        TEMPLATE,
        { status: ApprovalDecision.REJECTED },
        req({ user: { tenant_id: TENANT } }),
      ),
    ).toThrow(ForbiddenException);
    expect(service.review).not.toHaveBeenCalled();
  });

  it('throws Forbidden without tenant context', () => {
    expect(() =>
      controller.list(req({ user: { sub: USER } }), {} as never),
    ).toThrow(ForbiddenException);
    expect(() =>
      controller.review(
        TEMPLATE,
        { status: ApprovalDecision.APPROVED },
        req({ user: { sub: USER } }),
      ),
    ).toThrow(ForbiddenException);
  });
});
