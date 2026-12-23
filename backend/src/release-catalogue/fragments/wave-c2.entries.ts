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

const UNIVERSITY = '/api/v1/university/governance';

const WAVE_C2_DOMAINS: Record<WaveC2Area, string> = {
  research_policies: 'university',
  registration_policies: 'university',
  research_decisions: 'university',
  qualification_policies: 'university',
  qualification_facts: 'university',
  welfare_assignments: 'boarding',
  placement_assignments: 'boarding',
  hr_assignments: 'staff',
};

const WAVE_C2_AREAS: Record<
  WaveC2Area,
  {
    root: string;
    requirement: string;
    acceptance: string;
    data: string;
    subject: string;
    operations: readonly (readonly [string, string])[];
  }
> = {
  research_policies: {
    root: `${UNIVERSITY}/research-policies/:family`,
    requirement: 'BP-BLUEPRINT-0606-001',
    acceptance: 'BP-BLUEPRINT-0606-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'school research policy',
    operations: [
      ['draft', 'POST /drafts'],
      ['publish', 'POST /publications'],
      ['withdraw', 'POST /withdrawals'],
      ['current', 'GET /current'],
      ['version', 'GET /versions/:id'],
    ],
  },
  registration_policies: {
    root: `${UNIVERSITY}/registration-policies/:family`,
    requirement: 'BP-BLUEPRINT-0505-001',
    acceptance: 'BP-BLUEPRINT-0505-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'school registration policy',
    operations: [
      ['draft', 'POST /drafts'],
      ['publish', 'POST /publications'],
      ['withdraw', 'POST /withdrawals'],
      ['current', 'GET /current'],
      ['version', 'GET /versions/:id'],
    ],
  },
  research_decisions: {
    root: `${UNIVERSITY}/research-decisions`,
    requirement: 'BP-BLUEPRINT-0597-001',
    acceptance: 'BP-BLUEPRINT-0597-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'research panel or capability decision',
    operations: [
      ['appoint', 'POST /appointments'],
      ['end', 'POST /endings'],
      ['issue_capability', 'POST /capability-issues'],
      ['revoke_capability', 'POST /capability-revocations'],
      ['current', 'GET /current'],
      ['version', 'GET /versions/:id'],
    ],
  },
  qualification_policies: {
    root: `${UNIVERSITY}/qualifications/:family/policies`,
    requirement: 'BP-BLUEPRINT-0596-001',
    acceptance: 'BP-BLUEPRINT-0596-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'qualification policy',
    operations: [
      ['draft', 'POST /drafts'],
      ['publish', 'POST '],
      ['current', 'GET /current'],
      ['version', 'GET /versions/:id'],
    ],
  },
  qualification_facts: {
    root: `${UNIVERSITY}/qualifications/:family/facts`,
    requirement: 'BP-BLUEPRINT-0596-001',
    acceptance: 'BP-BLUEPRINT-0596-AC-001',
    data: 'TENANT_ACADEMIC_RECORD',
    subject: 'qualification attestation',
    operations: [
      ['record', 'POST '],
      ['current', 'GET /current'],
      ['version', 'GET /versions/:id'],
    ],
  },
  welfare_assignments: {
    root: '/api/v1/boarding/schools/:schoolId/welfare-assignments',
    requirement: 'BP-BOARDING-WELFARE-001',
    acceptance: 'BP-BOARDING-WELFARE-AC-001',
    data: 'TENANT_RECORD',
    subject: 'boarding welfare assignment',
    operations: [
      ['decide', 'POST /decisions'],
      ['history', 'GET '],
    ],
  },
  placement_assignments: {
    root: '/api/v1/boarding/schools/:schoolId/placement-assignments',
    requirement: 'BP-BOARDING-PLACE-001',
    acceptance: 'BP-BOARDING-PLACE-AC-001',
    data: 'TENANT_RECORD',
    subject: 'boarding placement assignment',
    operations: [
      ['decide', 'POST /decisions'],
      ['history', 'GET '],
    ],
  },
  hr_assignments: {
    root: '/api/v1/staff/schools/:schoolId/hr-assignments',
    requirement: 'BP-EMPLOYMENT-TERMS-001',
    acceptance: 'BP-EMPLOYMENT-TERMS-AC-001',
    data: 'TENANT_RECORD',
    subject: 'staff assignment',
    operations: [
      ['decide', 'POST /decisions'],
      ['history', 'GET '],
    ],
  },
};

function waveC2Entries(): CatalogueEntry[] {
  const areas = Object.keys(WAVE_C2_DOMAINS) as WaveC2Area[];
  return areas.flatMap((area) => {
    const spec = WAVE_C2_AREAS[area];
    const prefix = `${WAVE_C2_DOMAINS[area]}.${area}`;
    return spec.operations.map(([name, route]): CatalogueEntry => {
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
          'school-role-scope',
          'school-named-approver',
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
        duty_separation: write
          ? 'a school-named approver decides; nobody approves their own item'
          : 'read-only',
        projection: 'the declared response view only',
        effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
        semantic_digest: `sem.v1:${id}`,
      };
    });
  });
}

export const WAVE_C2_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  waveC2Entries();
