import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

/**
 * Wave c2: one entry per new route. Being listed admits nothing; an operation
 * stays refused until a signed manifest admits it.
 *
 * The catalogue check transpiles release-catalogue.entries.ts and refuses any
 * runtime import there, so that file carries these same entries in its own
 * text. wiring/wave-c2.wiring.spec.ts holds the two copies equal.
 */
type WaveC2Area =
  | 'research_policies'
  | 'registration_policies'
  | 'research_decisions'
  | 'qualification_policies'
  | 'qualification_facts'
  | 'welfare_assignments'
  | 'placement_assignments'
  | 'hr_assignments';

/** Who the handler lets through, as built (not what a release admits). */
type WaveC2Authority = 'approver' | 'proposer' | 'role' | 'subject_or_approver';

const WAVE_C2_GATES: Record<WaveC2Authority, readonly string[]> = {
  approver: ['school-named-approver'],
  proposer: ['school-role-scope', 'policy-proposer-role'],
  role: ['school-role-scope'],
  subject_or_approver: ['subject-or-school-named-approver'],
};

const WAVE_C2_UNIVERSITY = '/api/v1/university/governance';

const WAVE_C2_ORDER: readonly WaveC2Area[] = [
  'research_policies',
  'registration_policies',
  'research_decisions',
  'qualification_policies',
  'qualification_facts',
  'welfare_assignments',
  'placement_assignments',
  'hr_assignments',
];

const WAVE_C2_AREAS: Record<
  WaveC2Area,
  {
    domain: string;
    root: string;
    requirement: string;
    acceptance: string;
    data: string;
    subject: string;
    operations: readonly (readonly [string, string, WaveC2Authority])[];
  }
> = {
  research_policies: {
    domain: 'university',
    root: `${WAVE_C2_UNIVERSITY}/research-policies/:family`,
    requirement: 'BP-BLUEPRINT-0606-001',
    acceptance: 'BP-BLUEPRINT-0606-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'school research policy',
    operations: [
      ['draft', 'POST /drafts', 'proposer'],
      ['publish', 'POST /publications', 'approver'],
      ['withdraw', 'POST /withdrawals', 'approver'],
      ['current', 'GET /current', 'role'],
      ['version', 'GET /versions/:id', 'role'],
    ],
  },
  registration_policies: {
    domain: 'university',
    root: `${WAVE_C2_UNIVERSITY}/registration-policies/:family`,
    requirement: 'BP-BLUEPRINT-0505-001',
    acceptance: 'BP-BLUEPRINT-0505-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'school registration policy',
    operations: [
      ['draft', 'POST /drafts', 'proposer'],
      ['publish', 'POST /publications', 'approver'],
      ['withdraw', 'POST /withdrawals', 'approver'],
      ['current', 'GET /current', 'role'],
      ['version', 'GET /versions/:id', 'role'],
    ],
  },
  research_decisions: {
    domain: 'university',
    root: `${WAVE_C2_UNIVERSITY}/research-decisions`,
    requirement: 'BP-BLUEPRINT-0597-001',
    acceptance: 'BP-BLUEPRINT-0597-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'research panel or capability decision',
    operations: [
      ['appoint', 'POST /appointments', 'approver'],
      ['end', 'POST /endings', 'approver'],
      ['issue_capability', 'POST /capability-issues', 'approver'],
      ['revoke_capability', 'POST /capability-revocations', 'approver'],
      ['current', 'GET /current', 'subject_or_approver'],
      ['version', 'GET /versions/:id', 'subject_or_approver'],
    ],
  },
  qualification_policies: {
    domain: 'university',
    root: `${WAVE_C2_UNIVERSITY}/qualifications/:family/policies`,
    requirement: 'BP-BLUEPRINT-0596-001',
    acceptance: 'BP-BLUEPRINT-0596-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'qualification policy',
    operations: [
      ['draft', 'POST /drafts', 'approver'],
      ['publish', 'POST ', 'approver'],
      ['current', 'GET /current', 'approver'],
      ['version', 'GET /versions/:id', 'approver'],
    ],
  },
  qualification_facts: {
    domain: 'university',
    root: `${WAVE_C2_UNIVERSITY}/qualifications/:family/facts`,
    requirement: 'BP-BLUEPRINT-0596-001',
    acceptance: 'BP-BLUEPRINT-0596-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'qualification attestation',
    operations: [
      ['record', 'POST ', 'approver'],
      ['current', 'GET /current', 'approver'],
      ['version', 'GET /versions/:id', 'approver'],
    ],
  },
  welfare_assignments: {
    domain: 'boarding',
    root: '/api/v1/boarding/schools/:schoolId/welfare-assignments',
    requirement: 'BP-BOARDING-WELFARE-001',
    acceptance: 'BP-BOARDING-WELFARE-AC-001',
    data: 'TENANT_RECORD',
    subject: 'boarding welfare assignment',
    operations: [
      ['decide', 'POST /decisions', 'approver'],
      ['history', 'GET ', 'approver'],
    ],
  },
  placement_assignments: {
    domain: 'boarding',
    root: '/api/v1/boarding/schools/:schoolId/placement-assignments',
    requirement: 'BP-BOARDING-PLACE-001',
    acceptance: 'BP-BOARDING-PLACE-AC-001',
    data: 'TENANT_RECORD',
    subject: 'boarding placement assignment',
    operations: [
      ['decide', 'POST /decisions', 'approver'],
      ['history', 'GET ', 'approver'],
    ],
  },
  hr_assignments: {
    domain: 'staff',
    root: '/api/v1/staff/schools/:schoolId/hr-assignments',
    requirement: 'BP-EMPLOYMENT-TERMS-001',
    acceptance: 'BP-EMPLOYMENT-TERMS-AC-001',
    data: 'TENANT_RECORD',
    subject: 'staff assignment',
    operations: [
      ['decide', 'POST /decisions', 'approver'],
      ['history', 'GET ', 'approver'],
    ],
  },
};

const WAVE_C2_DUTIES: Record<WaveC2Authority, string> = {
  approver: 'a school-named approver; nobody approves their own item',
  proposer: 'drafting is not approval; another school-named approver publishes',
  role: 'read-only',
  subject_or_approver: 'read-only; the subject or a school-named approver',
};

function waveC2Entries(): CatalogueEntry[] {
  return WAVE_C2_ORDER.flatMap((area) => {
    const spec = WAVE_C2_AREAS[area];
    const prefix = `${spec.domain}.${area}`;
    return spec.operations.map(([name, route, authority]): CatalogueEntry => {
      const [method, suffix] = route.split(' ');
      const write = method === 'POST';
      const id = `${prefix}.${name}`;
      return {
        catalogue_operation_id: id,
        operation_class: 'BUSINESS_HTTP',
        artifact_member: 'backend',
        binding: `${method} ${spec.root}${suffix}`,
        client_versions: [],
        requirement_id: spec.requirement,
        acceptance_ids: [spec.acceptance],
        scope_kind: 'TENANT_SCHOOL_RESOURCE',
        authentication_class: 'USER',
        dependencies: name === 'publish' ? [`${prefix}.draft`] : [],
        data_class: spec.data,
        effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
        idempotency: write ? 'INTENT_ID' : 'NONE',
        gates: [
          'supabase-session',
          ...WAVE_C2_GATES[authority],
          'tenant-school-predicate',
          'manifest-admission',
          ...(write ? ['intent-idempotency'] : []),
        ],
        audit_policy: 'denial-audited-no-payload',
        signals: ['release_operation_denied_total'],
        recovery_path: write
          ? 'replay the same intent id; a changed request conflicts and writes nothing'
          : 'repeat the read',
        purpose: `${name.replace('_', ' ')}: ${spec.subject}`,
        resource_scope: `one ${spec.subject} of the caller's tenant and leaf school`,
        duty_separation: WAVE_C2_DUTIES[authority],
        projection: 'the declared response view only',
        effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
        semantic_digest: `sem.v1:${id}`,
      };
    });
  });
}

export const WAVE_C2_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  waveC2Entries();
