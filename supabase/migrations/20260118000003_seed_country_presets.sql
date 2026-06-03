-- Migration: Seed Country Presets
-- Purpose: Add African countries to the country_presets table for onboarding
-- These are lookup data needed during signup before tenant creation

-- ============================================================================
-- SEED AFRICAN COUNTRIES FOR ONBOARDING
-- Schema: id (VARCHAR(2) = country code), name, currency, timezone, education_system, 
--         academic_year_start, academic_year_end, grading_system, created_at
-- ============================================================================

INSERT INTO public.country_presets (id, name, currency, timezone, education_system, academic_year_start, academic_year_end, created_at)
VALUES
  -- East Africa
  ('KE', 'Kenya', 'KES', 'Africa/Nairobi', '8-4-4', 1, 12, NOW()),
  ('UG', 'Uganda', 'UGX', 'Africa/Kampala', 'O-Level/A-Level', 2, 12, NOW()),
  ('TZ', 'Tanzania', 'TZS', 'Africa/Dar_es_Salaam', '2-7-4-2-3+', 1, 12, NOW()),
  ('RW', 'Rwanda', 'RWF', 'Africa/Kigali', '6-3-3-4', 1, 12, NOW()),
  ('ET', 'Ethiopia', 'ETB', 'Africa/Addis_Ababa', '8-4-4', 9, 7, NOW()),
  ('SS', 'South Sudan', 'SSP', 'Africa/Juba', '8-4-4', 1, 12, NOW()),
  ('BI', 'Burundi', 'BIF', 'Africa/Bujumbura', '6-4-3-4', 9, 7, NOW()),
  
  -- West Africa
  ('NG', 'Nigeria', 'NGN', 'Africa/Lagos', '6-3-3-4', 9, 7, NOW()),
  ('GH', 'Ghana', 'GHS', 'Africa/Accra', '6-3-3-4', 9, 7, NOW()),
  ('SN', 'Senegal', 'XOF', 'Africa/Dakar', 'French-Based', 10, 7, NOW()),
  ('CI', 'Ivory Coast', 'XOF', 'Africa/Abidjan', 'French-Based', 9, 7, NOW()),
  ('CM', 'Cameroon', 'XAF', 'Africa/Douala', 'French/British', 9, 7, NOW()),
  
  -- Southern Africa
  ('ZA', 'South Africa', 'ZAR', 'Africa/Johannesburg', '7-5', 1, 12, NOW()),
  ('ZW', 'Zimbabwe', 'ZWL', 'Africa/Harare', 'ZIMSEC', 1, 12, NOW()),
  ('ZM', 'Zambia', 'ZMW', 'Africa/Lusaka', '7-5-4', 1, 12, NOW()),
  ('BW', 'Botswana', 'BWP', 'Africa/Gaborone', '7-5-2', 1, 12, NOW()),
  ('MW', 'Malawi', 'MWK', 'Africa/Blantyre', '8-4-4', 9, 7, NOW()),
  ('MZ', 'Mozambique', 'MZN', 'Africa/Maputo', 'Portuguese', 1, 12, NOW()),
  
  -- North Africa
  ('EG', 'Egypt', 'EGP', 'Africa/Cairo', 'Egyptian', 9, 6, NOW()),
  ('MA', 'Morocco', 'MAD', 'Africa/Casablanca', 'French-Based', 9, 7, NOW())
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  currency = EXCLUDED.currency,
  timezone = EXCLUDED.timezone,
  education_system = EXCLUDED.education_system,
  academic_year_start = EXCLUDED.academic_year_start,
  academic_year_end = EXCLUDED.academic_year_end;
