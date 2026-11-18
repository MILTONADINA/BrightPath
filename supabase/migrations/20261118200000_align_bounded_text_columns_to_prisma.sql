-- INV-DATA-012: align text columns with the length-bounded types the Prisma
-- schema declares (@db.VarChar(n) / @db.Char(n)). Each bound equals the
-- column's existing CHECK (char_length/regex/IN-list) where one exists, so no
-- row that satisfies the current constraints can be rejected. No USING clause:
-- an over-length value fails the migration loudly instead of being truncated.
BEGIN;

ALTER TABLE public.activity_event_versions
  ALTER COLUMN intent_id TYPE varchar(128),
  ALTER COLUMN location TYPE varchar(255);
ALTER TABLE public.activity_events
  ALTER COLUMN status TYPE varchar(20);
ALTER TABLE public.activity_media_publications
  ALTER COLUMN audience TYPE varchar(64),
  ALTER COLUMN intent_id TYPE varchar(128),
  ALTER COLUMN scan_state_at_publish TYPE varchar(20),
  ALTER COLUMN state TYPE varchar(20),
  ALTER COLUMN withdraw_intent_id TYPE varchar(128),
  ALTER COLUMN withdraw_reason TYPE varchar(500);
ALTER TABLE public.activity_participation_records
  ALTER COLUMN intent_id TYPE varchar(128),
  ALTER COLUMN period_id TYPE varchar(64),
  ALTER COLUMN status TYPE varchar(20),
  ALTER COLUMN withdraw_intent_id TYPE varchar(128);
ALTER TABLE public.activity_recognitions
  ALTER COLUMN audience TYPE varchar(64),
  ALTER COLUMN intent_id TYPE varchar(128),
  ALTER COLUMN minimization TYPE varchar(32),
  ALTER COLUMN state TYPE varchar(20),
  ALTER COLUMN withdraw_intent_id TYPE varchar(128),
  ALTER COLUMN withdraw_reason TYPE varchar(500);
ALTER TABLE public.activity_result_versions
  ALTER COLUMN intent_id TYPE varchar(128),
  ALTER COLUMN reason TYPE varchar(500),
  ALTER COLUMN source_ref TYPE varchar(255),
  ALTER COLUMN value TYPE varchar(500);
ALTER TABLE public.assessment_definition_versions
  ALTER COLUMN unit TYPE varchar(50);
ALTER TABLE public.assessment_policy_versions
  ALTER COLUMN rounding_policy TYPE varchar(50);
ALTER TABLE public.asset_custody_events
  ALTER COLUMN event_type TYPE varchar(20);
ALTER TABLE public.clinical_emergency_actions
  ALTER COLUMN disclosure_scope TYPE varchar(64),
  ALTER COLUMN review_state TYPE varchar(32);
ALTER TABLE public.clinical_referrals
  ALTER COLUMN dispatch_state TYPE varchar(32),
  ALTER COLUMN follow_up_state TYPE varchar(32);
ALTER TABLE public.clinical_service_obligations
  ALTER COLUMN obligation_state TYPE varchar(32);
ALTER TABLE public.conduct_conflict_checks
  ALTER COLUMN role TYPE varchar(30);
ALTER TABLE public.employment_appeal_events
  ALTER COLUMN event_kind TYPE varchar(20);
ALTER TABLE public.employment_appeals
  ALTER COLUMN outcome TYPE varchar(20);
ALTER TABLE public.employment_complaint_events
  ALTER COLUMN event_kind TYPE varchar(30);
ALTER TABLE public.employment_complaints
  ALTER COLUMN allegation_ref TYPE varchar(200),
  ALTER COLUMN category TYPE varchar(40),
  ALTER COLUMN status TYPE varchar(20);
ALTER TABLE public.employment_decisions
  ALTER COLUMN decision_kind TYPE varchar(20),
  ALTER COLUMN reasons_ref TYPE varchar(200);
ALTER TABLE public.employment_evidence_items
  ALTER COLUMN evidence_version_ref TYPE varchar(200),
  ALTER COLUMN item_kind TYPE varchar(30),
  ALTER COLUMN provenance_ref TYPE varchar(200);
ALTER TABLE public.employment_exit_work_items
  ALTER COLUMN evidence_ref TYPE varchar(200),
  ALTER COLUMN item_kind TYPE varchar(40),
  ALTER COLUMN status TYPE varchar(10);
ALTER TABLE public.employment_findings
  ALTER COLUMN evidence_version_ref TYPE varchar(200),
  ALTER COLUMN notice_ref TYPE varchar(200),
  ALTER COLUMN outcome TYPE varchar(20);
ALTER TABLE public.employment_policy_versions
  ALTER COLUMN policy_kind TYPE varchar(40);
ALTER TABLE public.employment_redundancy_proposals
  ALTER COLUMN appeal_window_ref TYPE varchar(200),
  ALTER COLUMN consultation_ref TYPE varchar(200),
  ALTER COLUMN employee_response_ref TYPE varchar(200),
  ALTER COLUMN evidence_version_ref TYPE varchar(200),
  ALTER COLUMN reasons_ref TYPE varchar(200);
ALTER TABLE public.employment_response_waivers
  ALTER COLUMN reason_ref TYPE varchar(200);
ALTER TABLE public.employment_responses
  ALTER COLUMN response_kind TYPE varchar(30),
  ALTER COLUMN response_ref TYPE varchar(200);
ALTER TABLE public.employment_safeguarding_escalations
  ALTER COLUMN evidence_custody_ref TYPE varchar(200),
  ALTER COLUMN reason_ref TYPE varchar(200),
  ALTER COLUMN route_ref TYPE varchar(200);
ALTER TABLE public.employment_safeguarding_reports
  ALTER COLUMN summary_short TYPE varchar(280),
  ALTER COLUMN urgency TYPE varchar(20);
ALTER TABLE public.employment_transfers
  ALTER COLUMN consent_ref TYPE varchar(200),
  ALTER COLUMN effective_terms_ref TYPE varchar(200),
  ALTER COLUMN legal_requirement_ref TYPE varchar(200);
ALTER TABLE public.employment_transitions
  ALTER COLUMN evidence_ref TYPE varchar(200),
  ALTER COLUMN transition_type TYPE varchar(40);
ALTER TABLE public.enrolment_memberships
  ALTER COLUMN request_digest TYPE varchar(64);
ALTER TABLE public.enrolment_prerequisite_policy_versions
  ALTER COLUMN request_digest TYPE varchar(64);
ALTER TABLE public.enrolment_prerequisite_records
  ALTER COLUMN request_digest TYPE varchar(64);
ALTER TABLE public.examiner_appointments
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.recruitment_accommodations
  ALTER COLUMN digest TYPE char(64);
ALTER TABLE public.recruitment_appeals
  ALTER COLUMN digest TYPE char(64),
  ALTER COLUMN original_evidence_digest TYPE char(64);
ALTER TABLE public.recruitment_application_intents
  ALTER COLUMN digest TYPE char(64);
ALTER TABLE public.recruitment_applications
  ALTER COLUMN contact_hash TYPE char(64);
ALTER TABLE public.recruitment_assessments
  ALTER COLUMN digest TYPE char(64);
ALTER TABLE public.recruitment_check_intents
  ALTER COLUMN digest TYPE char(64);
ALTER TABLE public.recruitment_decisions
  ALTER COLUMN digest TYPE char(64),
  ALTER COLUMN evidence_digest TYPE char(64);
ALTER TABLE public.recruitment_offer_deliveries
  ALTER COLUMN digest TYPE char(64);
ALTER TABLE public.recruitment_offer_operation_intents
  ALTER COLUMN digest TYPE char(64);
ALTER TABLE public.recruitment_offers
  ALTER COLUMN terms_digest TYPE char(64);
ALTER TABLE public.recruitment_operation_intents
  ALTER COLUMN digest TYPE char(64);
ALTER TABLE public.recruitment_policy_intents
  ALTER COLUMN digest TYPE char(64);
ALTER TABLE public.research_calendar_intervals
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_collection_events
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_correction_cycles
  ALTER COLUMN content_digest TYPE varchar(64),
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_data_grants
  ALTER COLUMN purpose TYPE varchar(30);
ALTER TABLE public.research_defence_records
  ALTER COLUMN attendance TYPE varchar(20),
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_draft_objects
  ALTER COLUMN classification TYPE varchar(30),
  ALTER COLUMN content_digest TYPE varchar(64),
  ALTER COLUMN intent_digest TYPE varchar(64),
  ALTER COLUMN quarantine_state TYPE varchar(20);
ALTER TABLE public.research_ethics_approvals
  ALTER COLUMN intent_digest TYPE varchar(64),
  ALTER COLUMN state TYPE varchar(20),
  ALTER COLUMN state_intent_digest TYPE varchar(64);
ALTER TABLE public.research_examination_decisions
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_progress_records
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_proposal_reviews
  ALTER COLUMN appeal_state TYPE varchar(20),
  ALTER COLUMN decision TYPE varchar(40),
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_proposal_versions
  ALTER COLUMN content_digest TYPE varchar(64),
  ALTER COLUMN intent_digest TYPE varchar(64),
  ALTER COLUMN provenance TYPE varchar(20),
  ALTER COLUMN transition TYPE varchar(40);
ALTER TABLE public.research_publication_records
  ALTER COLUMN identifier_kind TYPE varchar(20),
  ALTER COLUMN intent_digest TYPE varchar(64),
  ALTER COLUMN provenance_status TYPE varchar(40);
ALTER TABLE public.research_reminder_consents
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_reminder_rules
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_reminders
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_results
  ALTER COLUMN award_projection TYPE varchar(60),
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_review_corrections
  ALTER COLUMN intent_digest TYPE varchar(64),
  ALTER COLUMN kind TYPE varchar(20);
ALTER TABLE public.research_school_time_policies
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.research_thesis_submissions
  ALTER COLUMN content_digest TYPE varchar(64),
  ALTER COLUMN intent_digest TYPE varchar(64);
ALTER TABLE public.supervisor_assignments
  ALTER COLUMN intent_digest TYPE varchar(64),
  ALTER COLUMN role TYPE varchar(20);
ALTER TABLE public.tertiary_academic_period_versions
  ALTER COLUMN model TYPE varchar(16);
ALTER TABLE public.tertiary_registration_transitions
  ALTER COLUMN kind TYPE varchar(16);
ALTER TABLE public.transcript_fee_obligations
  ALTER COLUMN currency TYPE char(3);
ALTER TABLE public.university_exam_timetable
  ALTER COLUMN exam_mode TYPE varchar(20);

COMMIT;
