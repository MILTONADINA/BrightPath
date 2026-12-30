import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  ACTOR,
  ORG,
  StaffMemoryDb,
  TENANT,
  seedStaff,
} from './staff-memory-prisma.spec-helper';

export const SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG],
};

/**
 * A complaint case world for the feature-16 response-shape specs: a
 * complainant, a subject and an investigator in one school, the complaint,
 * and the acting user holding `role` on it (no conflict facts).
 */
export function caseWorld(role: string, events: string[] = []) {
  const db = new StaffMemoryDb();
  const complainant = seedStaff(db);
  const subject = seedStaff(db);
  const investigator = seedStaff(db, { user_id: ACTOR });
  const complaint = db.seed('employment_complaints', {
    tenant_id: TENANT,
    organization_id: ORG,
    complainant_staff_id: complainant.id,
  });
  for (const event_kind of events) {
    db.seed('employment_complaint_events', {
      tenant_id: TENANT,
      organization_id: ORG,
      complaint_id: complaint.id,
      event_kind,
    });
  }
  db.seed('employment_case_roles', {
    tenant_id: TENANT,
    organization_id: ORG,
    complaint_id: complaint.id,
    principal_id: ACTOR,
    role,
    revoked_at: null,
  });
  return { db, complainant, subject, investigator, complaint };
}
