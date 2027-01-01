/**
 * Feature 21 P3-34: the decision for every table that names a person and a
 * learner. A repo-contract test holds this list against the migrated schema.
 */
export const GUARDIAN_HOLD_TABLES: Record<string, string> = {
  boarding_diet_limits:
    'not reached: a record of a limit a guardian asked for; it grants no access or custody',
  boarding_recipient_authorizations:
    'reached: suspended with the hold, fenced, and asked again at the handover',
  clinical_referrals:
    'not reached: the recipient reference names the service referred to, a clinical record kept as history',
  clinical_service_obligations:
    'not reached: a payer reference on a billing record; payer purpose is separate from guardian authority (US-21.9)',
  collection_settlements: 'not reached: money history; it grants nothing',
  comm_recipient_relationships:
    'reached: the send step asks the case before delivering',
  exeat_requests:
    'not reached: typed pickup names; custody is released only by a boarding authorisation, which the hold covers',
  fee_reminder_logs: 'not reached: history of messages already sent',
  finance_obligation_batch_items:
    'not reached: a payer reference on a billing record (US-21.9)',
  finance_plan_agreements:
    'not reached: a payer agreement; payer purpose is separate from guardian authority (US-21.9)',
  gate_passes:
    'not reached: typed names with no account, and no backend writer creates a gate pass',
  guardian_link_cases: 'reached: the hold itself',
  guardian_link_held_rows: 'reached: the copy of the rows taken away',
  institution_policy_versions:
    'not reached: a school policy about guardians; it names no person',
  learner_relationships:
    'reached: disputed or revoked with the hold and fenced',
  ledger_adjustments: 'not reached: money history (US-21.9)',
  ledger_corrections: 'not reached: money history (US-21.9)',
  ledger_settlements: 'not reached: money history (US-21.9)',
  lms_capability_profile: 'not reached: a school setting; it names no person',
  lms_material_guardian_grants:
    'reached: its reader also requires the guardian link, which the hold removes',
  mentorship_requests:
    'not reached: a consent record already given; it grants no read of the learner',
  parent_student_links: 'reached: moved with the hold and fenced',
  parent_teacher_conversations:
    'not reached: a legacy table that no backend or edge code reads or writes',
  parent_verifications:
    'not reached: a verification record; a link it leads to is fenced',
  parental_consents:
    'not reached: history; a new consent requires the guardian link',
  payments:
    'not reached: money history; a new payer check requires the guardian link',
  student_guardians: 'reached: moved with the hold and fenced',
  student_transport: 'not reached: names a bus stop, not a person',
  students:
    'reached: the typed guardian address of a held person is dropped at every sender',
  transport_custody_events: 'not reached: history of handovers already made',
  transport_handover_authorities: 'reached: revoked with the hold and fenced',
};
