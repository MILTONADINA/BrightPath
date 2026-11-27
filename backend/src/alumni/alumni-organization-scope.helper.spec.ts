import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  alumniStudentScopeWhere,
  assertAlumniInScope,
  assertStudentInAlumniScope,
  eventOrganizerScopeWhere,
} from './alumni-organization-scope.helper';
import {
  ALUMNUS,
  buildConsentWorld,
  ROW_NOW,
  ROW_WINDOW,
  SCHOOL,
  TENANT,
  USER,
} from './alumni-consent-fake.spec-helper';
import {
  resolveStaffCtx,
  resolveSubjectCtx,
} from './alumni-consent-context.helper';
import {
  isPurposeAuthorized,
  putPurposeGrant,
} from './alumni-purpose-grants.helper';
import {
  admitAlumniAggregate,
  grantStateAt,
  type AlumniAggregateFacts,
} from '../common/graph-alumni-profile-consent-policy-helper';

const tenantWideScope = { tenantWide: true, organizationIds: [] };

describe('alumni organization scope', () => {
  const schoolA = { tenantWide: false, organizationIds: ['school-a'] };
  const tenantWide = { tenantWide: true, organizationIds: [] };

  it('filters alumni through the authoritative student school', () => {
    expect(alumniStudentScopeWhere(schoolA)).toEqual({
      students: { is: { organization_id: { in: ['school-a'] } } },
    });
    expect(alumniStudentScopeWhere(tenantWide)).toEqual({});
  });

  it('filters school-scoped events through the organizer staff school', () => {
    expect(eventOrganizerScopeWhere(schoolA)).toEqual({
      users: {
        is: {
          staff: {
            is: {
              organization_id: { in: ['school-a'] },
              deleted_at: null,
            },
          },
        },
      },
    });
  });

  it('fails closed when RolesGuard scope is absent', () => {
    expect(() => alumniStudentScopeWhere(undefined)).toThrow(
      ForbiddenException,
    );
  });

  it('rejects a same-tenant school-B alumnus on school-A authority', async () => {
    const prisma = {
      alumni: {
        findFirst: jest.fn().mockResolvedValue({
          students: { organization_id: 'school-b' },
        }),
      },
    } as unknown as PrismaService;

    await expect(
      assertAlumniInScope(prisma, 'tenant-1', 'alumni-b', schoolA),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('preserves same-school and explicit tenant-wide student access', async () => {
    const prisma = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-a',
          organization_id: 'school-a',
        }),
      },
    } as unknown as PrismaService;

    await expect(
      assertStudentInAlumniScope(prisma, 'tenant-1', 'student-a', schoolA),
    ).resolves.toBe('school-a');
    await expect(
      assertStudentInAlumniScope(prisma, 'tenant-1', 'student-a', tenantWide),
    ).resolves.toBeNull();
  });

  it('hides missing or foreign-tenant student identities', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    await expect(
      assertStudentInAlumniScope(prisma, 'tenant-1', 'foreign', tenantWide),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

/**
 * BPB-ALUMNI-PROFILE-CONSENT (feature 50) D3 anchor (FR-004, FR-005). The
 * scope helper's `requireAlumniScope` is the first refusal on the consent
 * context path; the aggregate admission and the identity loader behind it are
 * exercised here against the in-memory Prisma double.
 */
describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('primitive BP-BLUEPRINT-0686-AC-001 refuses an aggregate with missing tenant or leaf identity, purpose partition or immutable transition history and ignores timestamps for windows and consent', async () => {
    // Aggregate admission: each missing part is refused with its own reason.
    const full = {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      identity_version: 1,
      purpose: 'MENTORSHIP',
      transitions: [
        { version: 1, actor_id: USER },
        { version: 2, actor_id: USER },
      ],
    };
    expect(admitAlumniAggregate(full)).toEqual({ ok: true });
    const refusals: Array<[Partial<AlumniAggregateFacts>, string]> = [
      [{ tenant_id: null }, 'tenant_missing'],
      [{ organization_id: null }, 'leaf_missing'],
      [{ identity_version: null }, 'identity_version_missing'],
      [{ purpose: null }, 'purpose_partition_missing'],
      [{ purpose: 'ALL_PURPOSES' }, 'purpose_partition_missing'],
      [{ transitions: [] }, 'transition_history_missing'],
      // A rewritten history (a gap where version 1 was replaced) is refused.
      [
        { transitions: [{ version: 2, actor_id: USER }] },
        'transition_history_missing',
      ],
    ];
    for (const [patch, reason] of refusals) {
      expect(admitAlumniAggregate({ ...full, ...patch })).toEqual({
        ok: false,
        reason,
      });
    }

    // Identity loader: absent scope fails closed before any read; a stored
    // identity without its leaf school or version is refused on the staff and
    // subject paths alike.
    const { db, deps } = await buildConsentWorld();
    await expect(
      resolveStaffCtx(deps, TENANT, ALUMNUS, USER, undefined),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const identity = db.alumni.rows[0];
    identity.organization_id = null;
    await expect(
      resolveStaffCtx(deps, TENANT, ALUMNUS, USER, tenantWideScope),
    ).rejects.toMatchObject({ code: 'ALUMNI.AGGREGATE.INCOMPLETE' });
    await expect(resolveSubjectCtx(deps, TENANT, USER)).rejects.toMatchObject({
      code: 'ALUMNI.AGGREGATE.INCOMPLETE',
    });
    identity.organization_id = SCHOOL;
    identity.identity_version = 0;
    await expect(
      resolveStaffCtx(deps, TENANT, ALUMNUS, USER, tenantWideScope),
    ).rejects.toMatchObject({ code: 'ALUMNI.AGGREGATE.INCOMPLETE' });
    identity.identity_version = 1;

    // Timestamps never decide a window or consent: only the grant window,
    // the revocation and the evaluation instant do.
    const subject = await resolveSubjectCtx(deps, TENANT, USER);
    await putPurposeGrant(deps, subject, 'MENTORSHIP', {
      ...ROW_WINDOW,
      audience: 'STAFF',
      expected_version: 0,
      intent_id: 'ts-grant',
    });
    const grant = db.alumni_purpose_grants.rows[0];
    grant.created_at = new Date('2001-01-01T00:00:00Z');
    grant.updated_at = new Date('2099-01-01T00:00:00Z');
    expect(
      await isPurposeAuthorized(deps, subject, 'MENTORSHIP', 'STAFF', ROW_NOW),
    ).toBe(true);
    const afterWindow = new Date(ROW_WINDOW.window_end.getTime() + 1);
    expect(
      await isPurposeAuthorized(
        deps,
        subject,
        'MENTORSHIP',
        'STAFF',
        afterWindow,
      ),
    ).toBe(false);
    grant.created_at = afterWindow;
    grant.updated_at = afterWindow;
    expect(grantStateAt(grant as never, ROW_NOW)).toBe('GRANTED');
    expect(grantStateAt(grant as never, afterWindow)).toBe('EXPIRED');
    // A revocation is the only thing that ends consent inside the window.
    grant.updated_at = ROW_NOW;
    expect(
      await isPurposeAuthorized(deps, subject, 'MENTORSHIP', 'STAFF', ROW_NOW),
    ).toBe(true);
  });
});
