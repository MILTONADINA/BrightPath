-- Migration: Fix verification_codes RLS
-- NOTE: This migration was superseded by 20260324000003_fix_verification_codes_rls.sql
-- which uses the correct column name (identifier instead of user_id).
-- This file is kept as a no-op to maintain migration history ordering.

-- no-op
SELECT 1;
