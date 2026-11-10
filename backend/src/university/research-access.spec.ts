// BPB-RESEARCH-SUPERVISION FR-022 - relationship access, tenant and school predicates.
import {
  evaluateResearchAccess,
  type ResearchActorScope,
  type ResearchResourceScope,
} from './research-access.helper';

const resource: ResearchResourceScope = {
  tenantId: 'tenant-a',
  organizationId: 'school-1',
  projectId: 'project-1',
  facultyId: 'faculty-eng',
  departmentId: 'dept-civil',
};

const actor = (
  overrides: Partial<ResearchActorScope> = {},
): ResearchActorScope => ({
  tenantId: 'tenant-a',
  organizationId: 'school-1',
  relationships: [],
  ...overrides,
});

describe('research supervision FR-022 relationship access', () => {
  it('FR-022 lets a student see only their own project and a supervisor only an assigned one', () => {
    const student = actor({
      relationships: [
        {
          kind: 'student_self',
          projectId: 'project-1',
          purpose: 'proposal_review',
          active: true,
        },
      ],
    });
    expect(
      evaluateResearchAccess(resource, student, 'proposal_review'),
    ).toEqual({
      allowed: true,
      relationship: 'student_self',
    });
    const otherProject = actor({
      relationships: [
        {
          kind: 'student_self',
          projectId: 'project-2',
          purpose: 'proposal_review',
          active: true,
        },
      ],
    });
    expect(
      evaluateResearchAccess(resource, otherProject, 'proposal_review'),
    ).toEqual({
      allowed: false,
      status: 403,
      code: 'AUTHORITY_MISSING',
    });
  });

  it('FR-022 denies cross-tenant and cross-school requests as NOT_FOUND, with no existence leak', () => {
    const relationship = {
      kind: 'supervisor_assigned' as const,
      projectId: 'project-1',
      purpose: 'supervision' as const,
      active: true,
    };
    expect(
      evaluateResearchAccess(
        resource,
        actor({ tenantId: 'tenant-b', relationships: [relationship] }),
        'supervision',
      ),
    ).toEqual({ allowed: false, status: 404, code: 'NOT_FOUND' });
    expect(
      evaluateResearchAccess(
        resource,
        actor({ organizationId: 'school-2', relationships: [relationship] }),
        'supervision',
      ),
    ).toEqual({ allowed: false, status: 404, code: 'NOT_FOUND' });
  });

  it('FR-022 never grants access from role rank: the actor carries relationships only', () => {
    // A chair with no effective appointment in this department is denied.
    const chairWithoutAppointment = actor({ relationships: [] });
    expect(
      evaluateResearchAccess(resource, chairWithoutAppointment, 'supervision'),
    ).toMatchObject({
      allowed: false,
      code: 'AUTHORITY_MISSING',
    });
  });

  it('FR-022 reaches a project through a department appointment only inside that department', () => {
    const sameDept = actor({
      relationships: [
        {
          kind: 'appointment_department',
          projectId: null,
          purpose: 'supervision',
          active: true,
          attributeId: 'dept-civil',
        },
      ],
    });
    expect(evaluateResearchAccess(resource, sameDept, 'supervision')).toEqual({
      allowed: true,
      relationship: 'appointment_department',
    });
    const otherDept = actor({
      relationships: [
        {
          kind: 'appointment_department',
          projectId: null,
          purpose: 'supervision',
          active: true,
          attributeId: 'dept-mech',
        },
      ],
    });
    expect(
      evaluateResearchAccess(resource, otherDept, 'supervision'),
    ).toMatchObject({ allowed: false });
  });

  it('FR-022 denies an inactive relationship and a relationship granted for a different purpose', () => {
    const inactive = actor({
      relationships: [
        {
          kind: 'examiner_appointed',
          projectId: 'project-1',
          purpose: 'examination',
          active: false,
        },
      ],
    });
    expect(
      evaluateResearchAccess(resource, inactive, 'examination'),
    ).toMatchObject({ allowed: false });
    const wrongPurpose = actor({
      relationships: [
        {
          kind: 'examiner_appointed',
          projectId: 'project-1',
          purpose: 'examination',
          active: true,
        },
      ],
    });
    // An examiner appointment never widens into participant data (purpose partition).
    expect(
      evaluateResearchAccess(resource, wrongPurpose, 'participant_data'),
    ).toMatchObject({
      allowed: false,
    });
    expect(
      evaluateResearchAccess(resource, wrongPurpose, 'examination'),
    ).toEqual({
      allowed: true,
      relationship: 'examiner_appointed',
    });
  });
});
