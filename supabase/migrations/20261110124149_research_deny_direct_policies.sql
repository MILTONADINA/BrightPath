-- BPB-RESEARCH-SUPERVISION - direct-access deny policies for research tables.
--
-- Expand-only. The research tables created earlier on this branch enable RLS but
-- define no policy, so check-migration-rls.mjs reports them as no-policy. This
-- migration adds the repository's `<table>_deny_direct` policy to each one: anon
-- and authenticated are denied for every command. The backend (service_role)
-- bypasses RLS and predicates tenant and school explicitly, so no client path
-- gains access. Existing migration files are not edited.

BEGIN;

CREATE POLICY research_calendar_intervals_deny_direct ON public.research_calendar_intervals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_collection_events_deny_direct ON public.research_collection_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_data_grants_deny_direct ON public.research_data_grants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_draft_objects_deny_direct ON public.research_draft_objects
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_ethics_approvals_deny_direct ON public.research_ethics_approvals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_panel_members_deny_direct ON public.research_panel_members
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_progress_records_deny_direct ON public.research_progress_records
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_progress_rules_deny_direct ON public.research_progress_rules
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_proposal_reviews_deny_direct ON public.research_proposal_reviews
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_proposal_versions_deny_direct ON public.research_proposal_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_publication_records_deny_direct ON public.research_publication_records
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_reminder_consents_deny_direct ON public.research_reminder_consents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_reminder_rules_deny_direct ON public.research_reminder_rules
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_reminders_deny_direct ON public.research_reminders
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_review_corrections_deny_direct ON public.research_review_corrections
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY research_school_time_policies_deny_direct ON public.research_school_time_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
