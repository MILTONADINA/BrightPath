/**
 * Feature 16 FR-009 (BP-EMPLOYMENT-FINDING-001): recorded as NOT_PROVEN.
 *
 * The finding service checks the current finding_officer case role only when
 * the request names a complaint. Without complaint_id, the route admits any
 * ADMIN role label (employment-finding.controller.ts @Roles(UserRole.ADMIN))
 * and the service records the finding without asking whether the actor holds
 * current case authority. FR-009 requires current human authority, and FR-020
 * says role labels such as ADMIN never confer case access.
 *
 * This test pins the gap on the production service so that closing it turns
 * the test red and the row can be re-proven.
 */
import { Test } from '@nestjs/testing';
import { EmploymentFindingService } from './employment-finding.service';
import { CreateEmploymentFindingDto } from './dto/employment-finding.dto';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const SUBJECT = '00000000-0000-4000-8000-0000000000e2';
const ADMIN_USER = '00000000-0000-4000-8000-0000000000c9';

function harness() {
  const touched: string[] = [];
  const created: Record<string, unknown>[] = [];
  const tx: Record<string, unknown> = {
    staff: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        touched.push('staff.findFirst');
        if (where.id === SUBJECT)
          return { id: SUBJECT, organization_id: SCHOOL };
        // The admin has a staff record but holds no case role on anything.
        return { id: 'staff-admin' };
      },
    },
    employment_findings: {
      findFirst: async () => {
        touched.push('employment_findings.findFirst');
        return null;
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        touched.push('employment_findings.create');
        const row = { id: 'finding-1', ...data };
        created.push(row);
        return row;
      },
    },
    audit_logs: {
      create: async () => {
        touched.push('audit_logs.create');
        return {};
      },
    },
  };
  const guarded = new Proxy(tx, {
    get(target, prop) {
      if (typeof prop === 'symbol' || prop in target)
        return target[prop as string];
      // Any case-role, complaint or investigation lookup would land here.
      touched.push(`${String(prop)} (authority check)`);
      throw new Error(`no ${String(prop)} in this harness`);
    },
  });
  const prisma = {
    $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(guarded),
  };
  return { prisma, touched, created };
}

async function serviceOver(prisma: unknown) {
  const mod = await Test.createTestingModule({
    providers: [
      EmploymentFindingService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return mod.get(EmploymentFindingService);
}

describe('feature 16 finding row (US-16.3)', () => {
  it('feature 16 BP-EMPLOYMENT-FINDING-001 FR-009 NOT_PROVEN (without complaint_id a finding is recorded on the ADMIN role label alone: the service checks no current finding_officer case authority, contrary to FR-009 and FR-020)', async () => {
    const h = harness();
    const scope: ActorOrganizationScope = {
      tenantWide: true,
      organizationIds: [],
    };
    const svc = await serviceOver(h.prisma);

    const finding = await svc.record(
      SUBJECT,
      TENANT,
      scope,
      Object.assign(new CreateEmploymentFindingDto(), {
        intent_id: '00000000-0000-4000-8000-0000000000f1',
        outcome: 'upheld',
        evidence_version_ref: 'evidence/v3',
        notice_ref: 'notice/2026-12-01',
      }),
      ADMIN_USER,
    );

    // Evidence version and notice are cited, but no authority lookup ran.
    expect(finding).toMatchObject({
      finding_officer_id: ADMIN_USER,
      evidence_version_ref: 'evidence/v3',
      notice_ref: 'notice/2026-12-01',
      complaint_id: null,
    });
    expect(h.touched.filter((t) => t.includes('authority check'))).toEqual([]);
    expect(h.touched).toEqual([
      'staff.findFirst',
      'employment_findings.findFirst',
      'staff.findFirst',
      'employment_findings.create',
      'audit_logs.create',
    ]);
  });
});
