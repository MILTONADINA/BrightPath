/**
 * Feature 77 FR-039 / FR-040: supervisor assignment, examiner appointment,
 * result issue and the lists their screens pick from, all DISABLED. PENDING
 * REGISTRATION (ledger BM-402): each row cites its own operation id and no
 * release list names it. No accepted review on file.
 */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

export function researchActScreenEntries(
  artifactMember: CatalogueEntry['artifact_member'],
  denial: CatalogueEntry['signals'][number],
): CatalogueEntry[] {
  const row = (
    id: string,
    method: 'GET' | 'POST',
    path: string,
    purpose: string,
    duty: string,
  ): CatalogueEntry => ({
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: artifactMember,
    binding: `${method} /api/v1/university/research/${path}`,
    client_versions: [],
    requirement_id: id,
    acceptance_ids: [id],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: method === 'GET' ? 'NONE' : 'ZERO_OR_ONE',
    idempotency: method === 'GET' ? 'NONE' : 'INTENT_ID',
    gates: [
      'supabase-session',
      'research-capability',
      'no-impersonation',
      method === 'GET' ? 'read-only' : 'intent-idempotency',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy:
      method === 'GET'
        ? 'denial-audited-no-payload'
        : 'audit-event-without-payload',
    signals: [denial],
    recovery_path:
      method === 'GET'
        ? 'stateless read; no effect to replay'
        : 'repeat the same intent id to read the recorded outcome',
    purpose,
    resource_scope: 'research projects of the caller tenant and leaf school',
    duty_separation: duty,
    projection: 'the declared research fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  });
  const read = (id: string, path: string, purpose: string) =>
    row(
      `university.${id}`,
      'GET',
      path,
      purpose,
      'a read; nobody is offered their own project',
    );
  return [
    row(
      'university.research_supervisor_assignment.record',
      'POST',
      ':id/supervisors',
      'assign one supervisor to a research project',
      'never the appointee, the learner or an examiner of the project',
    ),
    row(
      'university.research_examiner_appointment.record',
      'POST',
      ':id/examiners',
      'appoint one examiner of a research project',
      'never the appointer, the learner or a supervisor of the project',
    ),
    row(
      'university.research_result.issue',
      'POST',
      ':id/results',
      'issue one immutable research result',
      'never the learner, a supervisor or an examiner of the project',
    ),
    read(
      'research_act_project.read',
      'acts/projects',
      'list the projects the caller may act on',
    ),
    read(
      'research_act_person.read',
      'acts/:id/people',
      'list the staff who may supervise or examine one project',
    ),
    read(
      'research_act_record.read',
      'acts/:id/records',
      'list the stored records an examination step names',
    ),
  ];
}
