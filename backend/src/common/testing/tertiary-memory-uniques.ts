// Mirrors the unique constraints and partial unique indexes of
// supabase/migrations/20261110124348_tertiary_admission_progression.sql so the
// in-memory test database refuses what the real one refuses.
export interface MemoryUnique {
  cols: string[];
  /** Partial unique index predicate; absent for a full constraint. */
  when?: { col: string; value: string };
}

export const TERTIARY_MEMORY_UNIQUES: Record<string, MemoryUnique[]> = {
  tertiary_policy_versions: [
    { cols: ['tenant_id', 'organization_id', 'policy_kind', 'version_no'] },
    { cols: ['tenant_id', 'intent_id'] },
    {
      cols: ['tenant_id', 'organization_id', 'policy_kind'],
      when: { col: 'status', value: 'published' },
    },
  ],
  tertiary_programme_offerings: [{ cols: ['tenant_id', 'intent_id'] }],
  tertiary_admission_cases: [{ cols: ['tenant_id', 'intent_id'] }],
  tertiary_admission_decisions: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'organization_id', 'case_id', 'base_version'] },
  ],
  tertiary_offer_responses: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'organization_id', 'decision_id'] },
  ],
  tertiary_equivalency_decisions: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'organization_id', 'case_id', 'version_no'] },
  ],
  tertiary_admission_waitlist_positions: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'organization_id', 'offering_id', 'case_id'] },
    { cols: ['tenant_id', 'organization_id', 'offering_id', 'priority_rank'] },
  ],
  tertiary_admission_waitlist_offers: [
    { cols: ['tenant_id', 'intent_id'] },
    {
      cols: ['tenant_id', 'organization_id', 'release_ref'],
      when: { col: 'state', value: 'CURRENT' },
    },
  ],
  tertiary_enrolments: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'organization_id', 'case_id'] },
  ],
  tertiary_admission_sequences: [
    { cols: ['tenant_id', 'organization_id', 'format_version'] },
  ],
  tertiary_admission_identifiers: [
    { cols: ['tenant_id', 'organization_id', 'enrolment_id'] },
    { cols: ['tenant_id', 'organization_id', 'admission_number'] },
    {
      cols: [
        'tenant_id',
        'organization_id',
        'format_version',
        'sequence_value',
      ],
    },
  ],
  tertiary_progression_decisions: [
    { cols: ['tenant_id', 'intent_id'] },
    {
      cols: [
        'tenant_id',
        'organization_id',
        'learner_ref',
        'kind',
        'version_no',
      ],
    },
  ],
  tertiary_deferral_decisions: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'organization_id', 'learner_ref', 'version_no'] },
  ],
  tertiary_deferral_reasons: [
    { cols: ['tenant_id', 'organization_id', 'deferral_id'] },
  ],
  tertiary_clearances: [
    { cols: ['tenant_id', 'intent_id'] },
    {
      cols: [
        'tenant_id',
        'organization_id',
        'learner_ref',
        'kind',
        'version_no',
      ],
    },
  ],
  tertiary_award_classifications: [{ cols: ['tenant_id', 'intent_id'] }],
  tertiary_awards: [
    { cols: ['tenant_id', 'intent_id'] },
    {
      cols: [
        'tenant_id',
        'organization_id',
        'learner_ref',
        'award_ref',
        'version_no',
      ],
    },
  ],
  tertiary_ceremonies: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'organization_id', 'ceremony_key', 'version_no'] },
  ],
  tertiary_ceremony_registrations: [
    { cols: ['tenant_id', 'intent_id'] },
    {
      cols: ['tenant_id', 'organization_id', 'ceremony_id', 'award_id'],
      when: { col: 'state', value: 'RESERVED' },
    },
  ],
  tertiary_ceremony_registration_events: [{ cols: ['tenant_id', 'intent_id'] }],
  tertiary_ceremony_attendance: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'organization_id', 'registration_id', 'version_no'] },
  ],
  tertiary_certificates: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'organization_id', 'content_sha256'] },
  ],
  tertiary_certificate_events: [{ cols: ['tenant_id', 'intent_id'] }],
  tertiary_alumni_invitations: [{ cols: ['tenant_id', 'intent_id'] }],
  // 20261230031205_tertiary_admission_drafts.sql
  tertiary_publication_drafts: [
    { cols: ['tenant_id', 'intent_id'] },
    {
      cols: [
        'tenant_id',
        'organization_id',
        'subject',
        'subject_key',
        'version_no',
      ],
    },
  ],
  tertiary_publication_acts: [
    { cols: ['tenant_id', 'intent_id'] },
    {
      cols: ['tenant_id', 'organization_id', 'draft_id'],
      when: { col: 'act', value: 'publish' },
    },
  ],
};
