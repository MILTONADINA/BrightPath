-- Security Fixes Part 2
-- Fixes mutable search paths for remaining located functions

-- =====================================================
-- Security: Fix Mutable Search Paths (Part 2)
-- =====================================================

-- Found in fee_reminders_communication.sql
ALTER FUNCTION "public"."process_fee_reminders"() SET search_path = public;

-- Found in ml_predictions.sql
ALTER FUNCTION "public"."predict_student_risk_ml"(uuid) SET search_path = public;
ALTER FUNCTION "public"."calculate_ml_risk_features"(uuid) SET search_path = public;

-- Found in parental_consents_sessions.sql
ALTER FUNCTION "public"."log_consent_change"() SET search_path = public;
