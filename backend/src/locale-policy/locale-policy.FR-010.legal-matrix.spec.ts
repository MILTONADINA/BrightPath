import type { PrismaService } from '../prisma/prisma.service';
import {
  ACTOR,
  mockPrisma,
  OTHER_TENANT,
  SCHOOL,
  TENANT,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyRightsAuthorityService } from './locale-policy-rights-authority.service';
import { LocalePolicyRightsIntakeService } from './locale-policy-rights-intake.service';

const body = {
  intent_id: 'intent-legal-0001',
  organization_id: SCHOOL,
  right_kind: 'erasure' as const,
  requester_kind: 'subject' as const,
  subject_identifier: 'ADM-010',
  channel: 'portal' as const,
};

function open(db: ReturnType<typeof mockPrisma>, tenantId = TENANT) {
  return new LocalePolicyRightsIntakeService(
    db as unknown as PrismaService,
    new LocalePolicyRightsAuthorityService(),
  ).open({ tenantId, actorId: ACTOR }, body);
}

function seeded() {
  const db = mockPrisma();
  db.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
  db.students.findFirst.mockResolvedValue({ id: 'student-1' });
  db.privacy_rights_cases.create.mockResolvedValue({ id: 'case-1' });
  return db;
}

describe('BP-LEGAL-001 FR-010 rights deadline comes from the approved jurisdiction matrix', () => {
  it('BP-LEGAL-001 FR-010: a case records the approved matrix version and policy reference, never a computed deadline', async () => {
    const db = seeded();
    db.jurisdiction_profiles.findFirst.mockResolvedValue({
      country_code: 'XX',
      matrix_version: 'M-7',
      rights_deadline_policy_ref: 'matrix:M-7#rights',
      retention_policy_ref: 'matrix:M-7#retention',
    });
    await open(db);
    const data = db.privacy_rights_cases.create.mock.calls[0][0].data;
    expect(data.matrix_version).toBe('M-7');
    expect(data.deadline_policy_ref).toBe('matrix:M-7#rights');
    expect(data.state).not.toBe('jurisdiction_pending');
    const numeric = Object.entries(data).filter(
      ([k, v]) =>
        typeof v === 'number' || (v instanceof Date && k !== 'clock_origin'),
    );
    expect(numeric).toEqual([]);
  });

  it('BP-LEGAL-001 FR-010: the jurisdiction is selected only by the server-derived tenant and only when approved', async () => {
    const db = seeded();
    await open(db, OTHER_TENANT);
    expect(db.jurisdiction_profiles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: OTHER_TENANT,
          approved_by_decision: { not: null },
        },
      }),
    );
  });

  it('BP-LEGAL-001 FR-010: without an approved profile the case is held with no deadline reference and no default', async () => {
    const db = seeded();
    await open(db);
    const data = db.privacy_rights_cases.create.mock.calls[0][0].data;
    expect(data.matrix_version).toBeNull();
    expect(data.deadline_policy_ref).toBeNull();
    expect(data.state).toBe('jurisdiction_pending');
  });
});
