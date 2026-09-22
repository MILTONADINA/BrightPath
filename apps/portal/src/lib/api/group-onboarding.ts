import { createSchool } from './owner/management';
import { invitePrincipal } from './owner/analytics-and-principals';

export interface GroupSchoolDraft {
  name: string;
  country_code: string;
  region: string;
  level: string;
  principal_name: string;
  principal_email: string;
  school_id?: string;
}

export interface GroupSchoolProvisioningResult {
  school_id?: string;
  complete: boolean;
  invitation_pending: boolean;
  message: string;
}

export class GroupSchoolProvisioningError extends Error {
  constructor(
    message: string,
    readonly schoolId?: string,
  ) {
    super(message);
    this.name = 'GroupSchoolProvisioningError';
  }
}

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase('en').replace(/\s+/g, ' ');
}

/** Stable, non-PII operation identity for a logical school-create request. */
export async function groupSchoolIdempotencyKey(
  organizationId: string,
  school: GroupSchoolDraft,
): Promise<string> {
  const canonical = JSON.stringify([
    organizationId,
    normalize(school.name),
    normalize(school.country_code),
    normalize(school.region),
    normalize(school.level),
  ]);
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canonical),
  );
  const hex = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `group-school-${hex}`;
}

export async function provisionGroupSchool(
  organizationId: string,
  school: GroupSchoolDraft,
): Promise<GroupSchoolProvisioningResult> {
  let schoolId = school.school_id;
  if (!schoolId) {
    const key = await groupSchoolIdempotencyKey(organizationId, school);
    const created = await createSchool(
      organizationId,
      {
        name: school.name.trim(),
        address: school.region.trim(),
        city: school.region.trim(),
        country: school.country_code,
        level: school.level,
        school_type: school.level,
        email: '',
        phone: '',
      },
      key,
    );
    schoolId = created.id;
  }

  let invitation: Awaited<ReturnType<typeof invitePrincipal>>;
  try {
    invitation = await invitePrincipal(
      schoolId,
      school.principal_email.trim().toLowerCase(),
      school.principal_name.trim(),
    );
  } catch (error: unknown) {
    throw new GroupSchoolProvisioningError(
      error instanceof Error
        ? `School created; principal invitation failed: ${error.message}`
        : 'School created; principal invitation did not complete.',
      schoolId,
    );
  }
  if (invitation.invitationStatus === 'pending_reconciliation') {
    return {
      school_id: schoolId,
      complete: false,
      invitation_pending: true,
      message:
        'The school was created, but invitation delivery is awaiting reconciliation.',
    };
  }
  return {
    school_id: schoolId,
    complete: true,
    invitation_pending: false,
    message: 'School created and principal invitation confirmed.',
  };
}
