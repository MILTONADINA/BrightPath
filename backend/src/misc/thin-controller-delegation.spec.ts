import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AlumniCollectionPagesController } from '../alumni/alumni-collection-pages.controller';
import { AttendanceSessionsController } from '../attendance/attendance-sessions.controller';
import { CommunicationApprovalsController } from '../communication/communication-approvals.controller';
import { CommunicationsPagesController } from '../communication/communications-pages.controller';
import { OwnerDirectoryPagesController } from '../owner/owner-directory-pages.controller';
import { applyParentConsentBatch } from '../parents/parents-consent-batch.helper';
import { ParentsConsentBatchController } from '../parents/parents-consent-batch.controller';
import { loadParentConsentPage } from '../parents/parents-consent-page.helper';
import { ParentsConsentsService } from '../parents/parents-consents.service';
import { resolveParentReadOrganizationIds } from '../parents/parents-access-scope.helper';
import { SyncConflictReadController } from '../sync/sync-conflict-read.controller';
import { assertTransportTargetOrganization } from '../transport/transport-read-organization-scope.helper';
import { UsersProfilePagesController } from '../users/users-profile-pages.controller';

jest.mock('../parents/parents-access-scope.helper', () => ({
  resolveParentReadOrganizationIds: jest.fn(),
}));
jest.mock('../parents/parents-consent-batch.helper', () => ({
  applyParentConsentBatch: jest.fn(),
}));
jest.mock('../parents/parents-consent-page.helper', () => ({
  loadParentConsentPage: jest.fn(),
}));

const organizationScope = {
  tenantWide: false,
  organizationIds: ['11111111-1111-4111-8111-111111111111'],
};

describe('thin controller delegation contracts', () => {
  beforeEach(() => jest.clearAllMocks());

  it('delegates alumni donation and event pages with tenant and role scope', async () => {
    const pages = {
      donations: jest.fn().mockResolvedValue({ data: ['donation'], meta: {} }),
      events: jest.fn().mockResolvedValue({ data: ['event'], meta: {} }),
    };
    const controller = new AlumniCollectionPagesController(pages as never);
    const req = {
      user: { tenant_id: 'tenant-a' },
      organizationScope,
    };
    const donationQuery = { limit: 20, year: 2026 };
    const eventQuery = { limit: 30, upcoming: true };

    await expect(
      controller.donations(req as never, donationQuery),
    ).resolves.toEqual({ success: true, data: ['donation'], meta: {} });
    await expect(controller.events(req as never, eventQuery)).resolves.toEqual({
      success: true,
      data: ['event'],
      meta: {},
    });
    expect(pages.donations).toHaveBeenCalledWith(
      'tenant-a',
      organizationScope,
      donationQuery,
    );
    expect(pages.events).toHaveBeenCalledWith(
      'tenant-a',
      organizationScope,
      eventQuery,
    );
  });

  it('refuses alumni pages with 403 when the request has no tenant', async () => {
    const pages = {
      donations: jest.fn().mockResolvedValue({ data: [], meta: {} }),
      events: jest.fn(),
    };
    const controller = new AlumniCollectionPagesController(pages as never);

    await expect(
      controller.donations({ user: undefined } as never, { limit: 10 }),
    ).rejects.toMatchObject({ status: 403 });

    expect(pages.donations).not.toHaveBeenCalled();
  });

  it('delegates both owner directory page shapes and preserves envelopes', async () => {
    const pages = {
      organizations: jest
        .fn()
        .mockResolvedValue({ data: ['organization'], meta: { total: 1 } }),
      schools: jest
        .fn()
        .mockResolvedValue({ data: ['school'], meta: { total: 1 } }),
    };
    const controller = new OwnerDirectoryPagesController(pages as never);
    const req = { user: { tenant_id: 'tenant-a' } };
    const query = { limit: 25 };

    await expect(
      controller.organizations(req as never, query),
    ).resolves.toEqual({
      success: true,
      data: ['organization'],
      meta: { total: 1 },
    });
    await expect(
      controller.schools('org-a', req as never, query),
    ).resolves.toEqual({
      success: true,
      data: ['school'],
      meta: { total: 1 },
    });
    expect(pages.organizations).toHaveBeenCalledWith('tenant-a', query);
    expect(pages.schools).toHaveBeenCalledWith('org-a', 'tenant-a', query);
  });

  it('resolves parent organization scope before each consent delegate', async () => {
    jest.mocked(resolveParentReadOrganizationIds).mockResolvedValue(['org-a']);
    const consents = {
      grantConsentBatch: jest.fn().mockResolvedValue({ saved: 1 }),
      getConsentRecordPage: jest.fn().mockResolvedValue({ data: [] }),
    };
    const prisma = { marker: 'prisma' };
    const controller = new ParentsConsentBatchController(
      consents as never,
      prisma as never,
    );
    const req = {
      user: { sub: 'actor-a', tenant_id: 'tenant-a' },
    };
    const decisions = [
      { studentId: 'student-a', consentType: 'photo', granted: true },
    ];
    const query = { limit: 10 };

    await expect(
      controller.grantBatch(req as never, 'parent-a', { decisions }),
    ).resolves.toEqual({ saved: 1 });
    await expect(
      controller.page(req as never, 'parent-a', query),
    ).resolves.toEqual({ data: [] });
    expect(resolveParentReadOrganizationIds).toHaveBeenCalledTimes(2);
    expect(resolveParentReadOrganizationIds).toHaveBeenCalledWith(
      prisma,
      'actor-a',
      'parent-a',
      'tenant-a',
    );
    expect(consents.grantConsentBatch).toHaveBeenCalledWith(
      'tenant-a',
      'parent-a',
      decisions,
      ['org-a'],
    );
    expect(consents.getConsentRecordPage).toHaveBeenCalledWith(
      'tenant-a',
      'parent-a',
      query,
      ['org-a'],
    );
  });

  it('keeps parent batch and page service delegation argument-complete', () => {
    jest.mocked(applyParentConsentBatch).mockReturnValue('batch' as never);
    jest.mocked(loadParentConsentPage).mockReturnValue('page' as never);
    const prisma = { marker: 'prisma' };
    const service = new ParentsConsentsService(prisma as never);
    const decisions = [
      { studentId: 'student-a', consentType: 'photo', granted: false },
    ];
    const query = { limit: 25 };

    expect(
      service.grantConsentBatch('tenant-a', 'parent-a', decisions, [
        'school-a',
      ]),
    ).toBe('batch');
    expect(
      service.getConsentRecordPage('tenant-a', 'parent-a', query, ['school-a']),
    ).toBe('page');
    expect(applyParentConsentBatch).toHaveBeenCalledWith(
      prisma,
      'tenant-a',
      'parent-a',
      decisions,
      ['school-a'],
    );
    expect(loadParentConsentPage).toHaveBeenCalledWith(
      prisma,
      'tenant-a',
      'parent-a',
      query,
      ['school-a'],
    );
  });

  it('fails closed when a successful parent-consent update cannot be reread', async () => {
    const parentalConsents = {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirst: jest.fn().mockResolvedValue(null),
    };
    const service = new ParentsConsentsService({
      parental_consents: parentalConsents,
    } as never);

    await expect(
      service.respondToConsent('tenant-a', 'consent-a', 'approved', [
        'school-a',
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(parentalConsents.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'consent-a',
        tenant_id: 'tenant-a',
        students: { organization_id: { in: ['school-a'] } },
      },
    });
  });

  it('delegates all attendance-session handlers with effective roles', () => {
    const attendance = {
      listSessions: jest.fn().mockReturnValue('list'),
      getSession: jest.fn().mockReturnValue('detail'),
      createSession: jest.fn().mockReturnValue('created'),
      getWeeklySummary: jest.fn().mockReturnValue('summary'),
    };
    const controller = new AttendanceSessionsController(attendance as never);
    const req = {
      user: { sub: 'actor-a' },
      userRoles: ['teacher'],
      authorizedRoles: ['class_teacher'],
    };

    expect(controller.listSessions(req as never, {})).toBe('list');
    expect(controller.getSession(req as never, 'session-a')).toBe('detail');
    expect(
      controller.createSession(req as never, {
        class_section_id: 'section-a',
        date: '2026-08-25',
      }),
    ).toBe('created');
    expect(controller.getWeeklySummary(req as never)).toBe('summary');
    expect(attendance.listSessions).toHaveBeenCalledWith(
      'actor-a',
      20,
      ['class_teacher'],
      undefined,
    );
    expect(attendance.getSession).toHaveBeenCalledWith('actor-a', 'session-a', [
      'class_teacher',
    ]);
    expect(attendance.createSession).toHaveBeenCalledWith(
      'actor-a',
      'section-a',
      '2026-08-25',
      ['teacher'],
    );
    expect(attendance.getWeeklySummary).toHaveBeenCalledWith('actor-a', [
      'class_teacher',
    ]);
  });

  it('delegates communication approval lifecycle with an audit for every action', () => {
    const service = {
      list: jest.fn().mockReturnValue('list'),
      create: jest.fn().mockReturnValue('created'),
      review: jest.fn().mockReturnValue('reviewed'),
    };
    const audit = { log: jest.fn() };
    const controller = new CommunicationApprovalsController(
      service as never,
      audit as never,
    );
    const authorizedRoleRows = [
      {
        role: 'principal',
        organization_id: organizationScope.organizationIds[0],
      },
    ];
    const req = {
      user: { tenant_id: 'tenant-a', sub: 'actor-a' },
      organizationScope,
      authorizedRoleRows,
      authorizedRoles: ['principal'],
    };
    const authority = {
      userId: 'actor-a',
      organizationScope,
      authorizedRoleRows,
      authorizedRoles: ['principal'],
    };
    const listQuery = { status: 'pending' };
    const createDto = { communicationId: 'communication-a' };
    const reviewDto = { status: 'approved', reviewNotes: 'Ready' };

    expect(controller.list(req as never, listQuery as never)).toBe('list');
    expect(controller.create(createDto as never, req as never)).toBe('created');
    expect(
      controller.review('approval-a', reviewDto as never, req as never),
    ).toBe('reviewed');
    expect(service.list).toHaveBeenCalledWith(
      'tenant-a',
      organizationScope,
      listQuery,
    );
    expect(service.create).toHaveBeenCalledWith(
      'tenant-a',
      authority,
      createDto,
    );
    expect(service.review).toHaveBeenCalledWith(
      'tenant-a',
      'approval-a',
      authority,
      reviewDto,
    );
    expect(audit.log).toHaveBeenCalledTimes(3);
    expect(audit.log).toHaveBeenLastCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-a',
        userId: 'actor-a',
        action: 'UPDATE',
        resourceId: 'approval-a',
        changes: { scope: 'approved' },
      }),
    );
  });

  it('returns only an authorized transport target organization', () => {
    expect(
      assertTransportTargetOrganization(
        organizationScope,
        { organization_id: organizationScope.organizationIds[0] },
        'Vehicle',
      ),
    ).toBe(organizationScope.organizationIds[0]);
    expect(() =>
      assertTransportTargetOrganization(organizationScope, null, 'Vehicle'),
    ).toThrow(NotFoundException);
  });

  it('delegates a profile page with organization scope and rejects no tenant', () => {
    const profiles = {
      getProfilesWithRolesPage: jest.fn().mockReturnValue('page'),
    };
    const controller = new UsersProfilePagesController(profiles as never);
    const query = { limit: 50 };

    expect(
      controller.list({ tenant_id: 'tenant-a' }, query, {
        organizationScope,
      } as never),
    ).toBe('page');
    expect(profiles.getProfilesWithRolesPage).toHaveBeenCalledWith(
      'tenant-a',
      query,
      organizationScope,
    );
    expect(() => controller.list({}, query)).toThrow(BadRequestException);
  });

  it('derives communication tenant context before page delegation', () => {
    const pages = { findPage: jest.fn().mockReturnValue('page') };
    const controller = new CommunicationsPagesController(pages as never);
    const query = { limit: 40, status: 'sent' };

    expect(
      controller.findPage({ user: { tenant_id: 'tenant-a' } } as never, query),
    ).toBe('page');
    expect(pages.findPage).toHaveBeenCalledWith('tenant-a', query);
    expect(() => controller.findPage({} as never, query)).toThrow(
      ForbiddenException,
    );
  });

  it('passes the complete authenticated sync conflict context', () => {
    const service = { read: jest.fn().mockReturnValue('current-row') };
    const controller = new SyncConflictReadController(service as never);
    const req = {
      user: { sub: 'actor-a', tenant_id: 'tenant-a' },
      userRoles: ['teacher'],
    };

    expect(
      controller.read(req as never, { table: 'grades', id: 'row-a' }),
    ).toBe('current-row');
    expect(service.read).toHaveBeenCalledWith(
      'grades',
      'row-a',
      'tenant-a',
      'actor-a',
      ['teacher'],
    );
    expect(() =>
      controller.read({ user: { sub: 'actor-a' }, userRoles: [] } as never, {
        table: 'grades',
        id: 'row-a',
      }),
    ).toThrow(BadRequestException);
  });
});
