-- Re-seed country presets for 10 African countries
-- This migration re-populates the country_presets table that was cleared by clear_all_data migration
INSERT INTO public.country_presets (id, name, currency, education, formats, messaging) VALUES
-- Kenya
('KE', 'Kenya',
'{"code": "KES", "symbol": "KSh", "decimals": 2, "format": "1,234.56"}'::jsonb,
'{"levels": [{"key": "primary", "label": "Primary School", "gradeSystem": [{"grade": "A", "points": 12, "maxScore": 100, "minScore": 80}, {"grade": "A-", "points": 11, "maxScore": 79, "minScore": 75}, {"grade": "B+", "points": 10, "maxScore": 74, "minScore": 70}, {"grade": "B", "points": 9, "maxScore": 69, "minScore": 65}, {"grade": "B-", "points": 8, "maxScore": 64, "minScore": 60}, {"grade": "C+", "points": 7, "maxScore": 59, "minScore": 55}, {"grade": "C", "points": 6, "maxScore": 54, "minScore": 50}, {"grade": "C-", "points": 5, "maxScore": 49, "minScore": 45}, {"grade": "D+", "points": 4, "maxScore": 44, "minScore": 40}, {"grade": "D", "points": 3, "maxScore": 39, "minScore": 35}, {"grade": "D-", "points": 2, "maxScore": 34, "minScore": 30}, {"grade": "E", "points": 1, "maxScore": 29, "minScore": 0}]}, {"key": "secondary", "label": "Secondary School (Form 1-4)", "gradeSystem": [{"grade": "A", "points": 12, "maxScore": 100, "minScore": 80}, {"grade": "A-", "points": 11, "maxScore": 79, "minScore": 75}, {"grade": "B+", "points": 10, "maxScore": 74, "minScore": 70}, {"grade": "B", "points": 9, "maxScore": 69, "minScore": 65}, {"grade": "B-", "points": 8, "maxScore": 64, "minScore": 60}, {"grade": "C+", "points": 7, "maxScore": 59, "minScore": 55}, {"grade": "C", "points": 6, "maxScore": 54, "minScore": 50}, {"grade": "C-", "points": 5, "maxScore": 49, "minScore": 45}, {"grade": "D+", "points": 4, "maxScore": 44, "minScore": 40}, {"grade": "D", "points": 3, "maxScore": 39, "minScore": 35}, {"grade": "D-", "points": 2, "maxScore": 34, "minScore": 30}, {"grade": "E", "points": 1, "maxScore": 29, "minScore": 0}]}], "examBoards": [{"name": "Kenya National Examinations Council", "acronym": "KNEC", "website": "https://www.knec.ac.ke"}], "defaultCalendar": {"terms": [{"end": "03-31", "name": "Term 1", "start": "01-04"}, {"end": "08-15", "name": "Term 2", "start": "05-01"}, {"end": "11-30", "name": "Term 3", "start": "09-01"}], "yearEnd": "11-30", "yearStart": "01-04"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Nairobi", "firstDayOfWeek": 0, "language": "en,sw"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+254"}'::jsonb),

-- Nigeria
('NG', 'Nigeria',
'{"code": "NGN", "symbol": "₦", "decimals": 2, "format": "1,234.56"}'::jsonb,
'{"levels": [{"key": "primary", "label": "Primary School", "gradeSystem": [{"grade": "A", "points": 5, "maxScore": 100, "minScore": 75, "description": "Excellent"}, {"grade": "B", "points": 4, "maxScore": 74, "minScore": 60, "description": "Very Good"}, {"grade": "C", "points": 3, "maxScore": 59, "minScore": 50, "description": "Good"}, {"grade": "D", "points": 2, "maxScore": 49, "minScore": 45, "description": "Pass"}, {"grade": "E", "points": 1, "maxScore": 44, "minScore": 40, "description": "Poor Pass"}, {"grade": "F", "points": 0, "maxScore": 39, "minScore": 0, "description": "Fail"}]}, {"key": "junior_secondary", "label": "Junior Secondary (JSS 1-3)", "gradeSystem": [{"grade": "A", "points": 5, "maxScore": 100, "minScore": 75}, {"grade": "B", "points": 4, "maxScore": 74, "minScore": 60}, {"grade": "C", "points": 3, "maxScore": 59, "minScore": 50}, {"grade": "D", "points": 2, "maxScore": 49, "minScore": 45}, {"grade": "E", "points": 1, "maxScore": 44, "minScore": 40}, {"grade": "F", "points": 0, "maxScore": 39, "minScore": 0}]}, {"key": "senior_secondary", "label": "Senior Secondary (SS 1-3)", "gradeSystem": [{"grade": "A1", "points": 9, "maxScore": 100, "minScore": 75, "description": "Excellent"}, {"grade": "B2", "points": 8, "maxScore": 74, "minScore": 70, "description": "Very Good"}, {"grade": "B3", "points": 7, "maxScore": 69, "minScore": 65, "description": "Good"}, {"grade": "C4", "points": 6, "maxScore": 64, "minScore": 60, "description": "Credit"}, {"grade": "C5", "points": 5, "maxScore": 59, "minScore": 55, "description": "Credit"}, {"grade": "C6", "points": 4, "maxScore": 54, "minScore": 50, "description": "Credit"}, {"grade": "D7", "points": 3, "maxScore": 49, "minScore": 45, "description": "Pass"}, {"grade": "E8", "points": 2, "maxScore": 44, "minScore": 40, "description": "Pass"}, {"grade": "F9", "points": 1, "maxScore": 39, "minScore": 0, "description": "Fail"}]}], "examBoards": [{"name": "West African Examinations Council", "acronym": "WAEC", "website": "https://www.waecnigeria.org"}, {"name": "National Examinations Council", "acronym": "NECO", "website": "https://www.neco.gov.ng"}], "defaultCalendar": {"terms": [{"end": "12-15", "name": "First Term", "start": "09-01"}, {"end": "04-05", "name": "Second Term", "start": "01-05"}, {"end": "07-31", "name": "Third Term", "start": "04-20"}], "yearEnd": "07-31", "yearStart": "09-01"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Lagos", "firstDayOfWeek": 0, "language": "en"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+234"}'::jsonb),

-- Ghana
('GH', 'Ghana',
'{"code": "GHS", "symbol": "GH₵", "decimals": 2, "format": "1,234.56"}'::jsonb,
'{"levels": [{"key": "primary", "label": "Primary School", "gradeSystem": [{"grade": "1", "points": 5, "maxScore": 100, "minScore": 80, "description": "Highest"}, {"grade": "2", "points": 4, "maxScore": 79, "minScore": 70, "description": "Higher"}, {"grade": "3", "points": 3, "maxScore": 69, "minScore": 60, "description": "High"}, {"grade": "4", "points": 2, "maxScore": 59, "minScore": 55, "description": "High Average"}, {"grade": "5", "points": 1, "maxScore": 54, "minScore": 50, "description": "Average"}, {"grade": "6", "points": 0, "maxScore": 49, "minScore": 45, "description": "Low Average"}, {"grade": "7", "points": 0, "maxScore": 44, "minScore": 40, "description": "Low"}, {"grade": "8", "points": 0, "maxScore": 39, "minScore": 35, "description": "Lower"}, {"grade": "9", "points": 0, "maxScore": 34, "minScore": 0, "description": "Lowest"}]}, {"key": "jhs", "label": "Junior High School (JHS 1-3)", "gradeSystem": [{"grade": "A1", "points": 9, "maxScore": 100, "minScore": 80}, {"grade": "B2", "points": 8, "maxScore": 79, "minScore": 70}, {"grade": "B3", "points": 7, "maxScore": 69, "minScore": 65}, {"grade": "C4", "points": 6, "maxScore": 64, "minScore": 60}, {"grade": "C5", "points": 5, "maxScore": 59, "minScore": 55}, {"grade": "C6", "points": 4, "maxScore": 54, "minScore": 50}, {"grade": "D7", "points": 3, "maxScore": 49, "minScore": 45}, {"grade": "E8", "points": 2, "maxScore": 44, "minScore": 40}, {"grade": "F9", "points": 1, "maxScore": 39, "minScore": 0}]}, {"key": "shs", "label": "Senior High School (SHS 1-3)", "gradeSystem": [{"grade": "A1", "points": 9, "maxScore": 100, "minScore": 80}, {"grade": "B2", "points": 8, "maxScore": 79, "minScore": 70}, {"grade": "B3", "points": 7, "maxScore": 69, "minScore": 65}, {"grade": "C4", "points": 6, "maxScore": 64, "minScore": 60}, {"grade": "C5", "points": 5, "maxScore": 59, "minScore": 55}, {"grade": "C6", "points": 4, "maxScore": 54, "minScore": 50}, {"grade": "D7", "points": 3, "maxScore": 49, "minScore": 45}, {"grade": "E8", "points": 2, "maxScore": 44, "minScore": 40}, {"grade": "F9", "points": 1, "maxScore": 39, "minScore": 0}]}], "examBoards": [{"name": "West African Examinations Council", "acronym": "WAEC", "website": "https://www.waecgh.org"}], "defaultCalendar": {"terms": [{"end": "12-20", "name": "First Term", "start": "09-01"}, {"end": "04-10", "name": "Second Term", "start": "01-10"}, {"end": "07-31", "name": "Third Term", "start": "04-25"}], "yearEnd": "07-31", "yearStart": "09-01"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Accra", "firstDayOfWeek": 0, "language": "en"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+233"}'::jsonb),

-- Uganda
('UG', 'Uganda',
'{"code": "UGX", "symbol": "UGX", "decimals": 0, "format": "1,234"}'::jsonb,
'{"levels": [{"key": "primary", "label": "Primary School (P.1-P.7)", "gradeSystem": [{"grade": "1", "points": 4, "maxScore": 100, "minScore": 80}, {"grade": "2", "points": 3, "maxScore": 79, "minScore": 65}, {"grade": "3", "points": 2, "maxScore": 64, "minScore": 55}, {"grade": "4", "points": 1, "maxScore": 54, "minScore": 45}, {"grade": "9", "points": 0, "maxScore": 44, "minScore": 0, "description": "Fail"}]}, {"key": "o_level", "label": "Ordinary Level (S.1-S.4)", "gradeSystem": [{"grade": "D1", "points": 1, "maxScore": 100, "minScore": 80, "description": "Distinction 1"}, {"grade": "D2", "points": 2, "maxScore": 79, "minScore": 75, "description": "Distinction 2"}, {"grade": "C3", "points": 3, "maxScore": 74, "minScore": 70, "description": "Credit 3"}, {"grade": "C4", "points": 4, "maxScore": 69, "minScore": 65, "description": "Credit 4"}, {"grade": "C5", "points": 5, "maxScore": 64, "minScore": 60, "description": "Credit 5"}, {"grade": "C6", "points": 6, "maxScore": 59, "minScore": 55, "description": "Credit 6"}, {"grade": "P7", "points": 7, "maxScore": 54, "minScore": 50, "description": "Pass 7"}, {"grade": "P8", "points": 8, "maxScore": 49, "minScore": 45, "description": "Pass 8"}, {"grade": "F9", "points": 9, "maxScore": 44, "minScore": 0, "description": "Fail"}]}, {"key": "a_level", "label": "Advanced Level (S.5-S.6)", "gradeSystem": [{"grade": "A", "points": 6, "maxScore": 100, "minScore": 75}, {"grade": "B", "points": 5, "maxScore": 74, "minScore": 65}, {"grade": "C", "points": 4, "maxScore": 64, "minScore": 55}, {"grade": "D", "points": 3, "maxScore": 54, "minScore": 50}, {"grade": "E", "points": 2, "maxScore": 49, "minScore": 45}, {"grade": "O", "points": 1, "maxScore": 44, "minScore": 40}, {"grade": "F", "points": 0, "maxScore": 39, "minScore": 0}]}], "examBoards": [{"name": "Uganda National Examinations Board", "acronym": "UNEB", "website": "https://www.uneb.ac.ug"}], "defaultCalendar": {"terms": [{"end": "05-15", "name": "First Term", "start": "02-01"}, {"end": "09-15", "name": "Second Term", "start": "06-01"}, {"end": "11-30", "name": "Third Term", "start": "10-01"}], "yearEnd": "11-30", "yearStart": "02-01"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Kampala", "firstDayOfWeek": 0, "language": "en"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+256"}'::jsonb),

-- Tanzania
('TZ', 'Tanzania',
'{"code": "TZS", "symbol": "TSh", "decimals": 2, "format": "1,234.56"}'::jsonb,
'{"levels": [{"key": "primary", "label": "Primary School (Std 1-7)", "gradeSystem": [{"grade": "A", "points": 5, "maxScore": 100, "minScore": 75}, {"grade": "B", "points": 4, "maxScore": 74, "minScore": 60}, {"grade": "C", "points": 3, "maxScore": 59, "minScore": 50}, {"grade": "D", "points": 2, "maxScore": 49, "minScore": 40}, {"grade": "F", "points": 0, "maxScore": 39, "minScore": 0}]}, {"key": "o_level", "label": "Ordinary Level (Form 1-4)", "gradeSystem": [{"grade": "A", "points": 1, "maxScore": 100, "minScore": 75}, {"grade": "B", "points": 2, "maxScore": 74, "minScore": 65}, {"grade": "C", "points": 3, "maxScore": 64, "minScore": 50}, {"grade": "D", "points": 4, "maxScore": 49, "minScore": 40}, {"grade": "F", "points": 5, "maxScore": 39, "minScore": 0}]}, {"key": "a_level", "label": "Advanced Level (Form 5-6)", "gradeSystem": [{"grade": "A", "points": 1, "maxScore": 100, "minScore": 80}, {"grade": "B", "points": 2, "maxScore": 79, "minScore": 70}, {"grade": "C", "points": 3, "maxScore": 69, "minScore": 60}, {"grade": "D", "points": 4, "maxScore": 59, "minScore": 50}, {"grade": "F", "points": 5, "maxScore": 49, "minScore": 0}]}], "examBoards": [{"name": "National Examinations Council of Tanzania", "acronym": "NECTA", "website": "https://www.necta.go.tz"}], "defaultCalendar": {"terms": [{"end": "04-30", "name": "First Term", "start": "01-15"}, {"end": "08-31", "name": "Second Term", "start": "05-15"}, {"end": "12-15", "name": "Third Term", "start": "09-15"}], "yearEnd": "12-15", "yearStart": "01-15"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Dar_es_Salaam", "firstDayOfWeek": 0, "language": "en,sw"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+255"}'::jsonb),

-- Rwanda
('RW', 'Rwanda',
'{"code": "RWF", "symbol": "RF", "decimals": 0, "format": "1,234"}'::jsonb,
'{"levels": [{"key": "primary", "label": "Primary School (P1-P6)", "gradeSystem": [{"grade": "A", "points": 5, "maxScore": 100, "minScore": 80}, {"grade": "B", "points": 4, "maxScore": 79, "minScore": 60}, {"grade": "C", "points": 3, "maxScore": 59, "minScore": 50}, {"grade": "D", "points": 2, "maxScore": 49, "minScore": 40}, {"grade": "F", "points": 0, "maxScore": 39, "minScore": 0}]}, {"key": "secondary", "label": "Secondary School (S1-S6)", "gradeSystem": [{"grade": "A", "points": 6, "maxScore": 100, "minScore": 80}, {"grade": "B", "points": 5, "maxScore": 79, "minScore": 70}, {"grade": "C", "points": 4, "maxScore": 69, "minScore": 60}, {"grade": "D", "points": 3, "maxScore": 59, "minScore": 50}, {"grade": "F", "points": 0, "maxScore": 49, "minScore": 0}]}], "examBoards": [{"name": "Rwanda Education Board", "acronym": "REB", "website": "https://www.reb.rw"}], "defaultCalendar": {"terms": [{"end": "03-31", "name": "Term 1", "start": "01-15"}, {"end": "07-31", "name": "Term 2", "start": "05-01"}, {"end": "11-30", "name": "Term 3", "start": "09-01"}], "yearEnd": "11-30", "yearStart": "01-15"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Kigali", "firstDayOfWeek": 0, "language": "en,fr,rw"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+250"}'::jsonb),

-- Ethiopia
('ET', 'Ethiopia',
'{"code": "ETB", "symbol": "Br", "decimals": 2, "format": "1,234.56"}'::jsonb,
'{"levels": [{"key": "primary", "label": "Primary School (Grade 1-8)", "gradeSystem": [{"grade": "A", "points": 4, "maxScore": 100, "minScore": 90}, {"grade": "B", "points": 3, "maxScore": 89, "minScore": 80}, {"grade": "C", "points": 2, "maxScore": 79, "minScore": 70}, {"grade": "D", "points": 1, "maxScore": 69, "minScore": 60}, {"grade": "F", "points": 0, "maxScore": 59, "minScore": 0}]}, {"key": "secondary", "label": "Secondary School (Grade 9-12)", "gradeSystem": [{"grade": "A", "points": 4, "maxScore": 100, "minScore": 90}, {"grade": "B", "points": 3, "maxScore": 89, "minScore": 80}, {"grade": "C", "points": 2, "maxScore": 79, "minScore": 70}, {"grade": "D", "points": 1, "maxScore": 69, "minScore": 60}, {"grade": "F", "points": 0, "maxScore": 59, "minScore": 0}]}], "examBoards": [{"name": "Ethiopian Ministry of Education", "acronym": "MoE"}], "defaultCalendar": {"terms": [{"end": "01-31", "name": "First Semester", "start": "09-11"}, {"end": "06-30", "name": "Second Semester", "start": "02-01"}], "yearEnd": "06-30", "yearStart": "09-11"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Addis_Ababa", "firstDayOfWeek": 0, "language": "en,am"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+251"}'::jsonb),

-- Zambia
('ZM', 'Zambia',
'{"code": "ZMW", "symbol": "ZK", "decimals": 2, "format": "1,234.56"}'::jsonb,
'{"levels": [{"key": "primary", "label": "Primary School (Grade 1-7)", "gradeSystem": [{"grade": "1", "points": 5, "maxScore": 100, "minScore": 80}, {"grade": "2", "points": 4, "maxScore": 79, "minScore": 70}, {"grade": "3", "points": 3, "maxScore": 69, "minScore": 60}, {"grade": "4", "points": 2, "maxScore": 59, "minScore": 50}, {"grade": "5", "points": 1, "maxScore": 49, "minScore": 40}, {"grade": "9", "points": 0, "maxScore": 39, "minScore": 0}]}, {"key": "secondary", "label": "Secondary School (Grade 8-12)", "gradeSystem": [{"grade": "1", "points": 5, "maxScore": 100, "minScore": 80}, {"grade": "2", "points": 4, "maxScore": 79, "minScore": 70}, {"grade": "3", "points": 3, "maxScore": 69, "minScore": 60}, {"grade": "4", "points": 2, "maxScore": 59, "minScore": 50}, {"grade": "5", "points": 1, "maxScore": 49, "minScore": 40}, {"grade": "9", "points": 0, "maxScore": 39, "minScore": 0}]}], "examBoards": [{"name": "Examinations Council of Zambia", "acronym": "ECZ", "website": "https://www.examscouncil.org.zm"}], "defaultCalendar": {"terms": [{"end": "04-30", "name": "First Term", "start": "01-15"}, {"end": "08-31", "name": "Second Term", "start": "05-15"}, {"end": "12-15", "name": "Third Term", "start": "09-15"}], "yearEnd": "12-15", "yearStart": "01-15"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Lusaka", "firstDayOfWeek": 0, "language": "en"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+260"}'::jsonb),

-- Malawi
('MW', 'Malawi',
'{"code": "MWK", "symbol": "MK", "decimals": 2, "format": "1,234.56"}'::jsonb,
'{"levels": [{"key": "primary", "label": "Primary School (Std 1-8)", "gradeSystem": [{"grade": "A", "points": 5, "maxScore": 100, "minScore": 80}, {"grade": "B", "points": 4, "maxScore": 79, "minScore": 70}, {"grade": "C", "points": 3, "maxScore": 69, "minScore": 60}, {"grade": "D", "points": 2, "maxScore": 59, "minScore": 50}, {"grade": "F", "points": 0, "maxScore": 49, "minScore": 0}]}, {"key": "secondary", "label": "Secondary School (Form 1-4)", "gradeSystem": [{"grade": "1", "points": 5, "maxScore": 100, "minScore": 80}, {"grade": "2", "points": 4, "maxScore": 79, "minScore": 70}, {"grade": "3", "points": 3, "maxScore": 69, "minScore": 60}, {"grade": "4", "points": 2, "maxScore": 59, "minScore": 50}, {"grade": "9", "points": 0, "maxScore": 49, "minScore": 0}]}], "examBoards": [{"name": "Malawi National Examinations Board", "acronym": "MANEB", "website": "https://www.maneb.edu.mw"}], "defaultCalendar": {"terms": [{"end": "04-30", "name": "First Term", "start": "01-15"}, {"end": "08-31", "name": "Second Term", "start": "05-15"}, {"end": "12-15", "name": "Third Term", "start": "09-15"}], "yearEnd": "12-15", "yearStart": "01-15"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Blantyre", "firstDayOfWeek": 0, "language": "en"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+265"}'::jsonb),

-- South Africa
('ZA', 'South Africa',
'{"code": "ZAR", "symbol": "R", "decimals": 2, "format": "1,234.56"}'::jsonb,
'{"levels": [{"key": "foundation", "label": "Foundation Phase (Grade R-3)", "gradeSystem": [{"grade": "7", "points": 7, "maxScore": 100, "minScore": 80, "description": "Outstanding"}, {"grade": "6", "points": 6, "maxScore": 79, "minScore": 70, "description": "Meritorious"}, {"grade": "5", "points": 5, "maxScore": 69, "minScore": 60, "description": "Substantial"}, {"grade": "4", "points": 4, "maxScore": 59, "minScore": 50, "description": "Moderate"}, {"grade": "3", "points": 3, "maxScore": 49, "minScore": 40, "description": "Adequate"}, {"grade": "2", "points": 2, "maxScore": 39, "minScore": 30, "description": "Partial"}, {"grade": "1", "points": 1, "maxScore": 29, "minScore": 0, "description": "Not Achieved"}]}, {"key": "intermediate", "label": "Intermediate Phase (Grade 4-6)", "gradeSystem": [{"grade": "7", "points": 7, "maxScore": 100, "minScore": 80}, {"grade": "6", "points": 6, "maxScore": 79, "minScore": 70}, {"grade": "5", "points": 5, "maxScore": 69, "minScore": 60}, {"grade": "4", "points": 4, "maxScore": 59, "minScore": 50}, {"grade": "3", "points": 3, "maxScore": 49, "minScore": 40}, {"grade": "2", "points": 2, "maxScore": 39, "minScore": 30}, {"grade": "1", "points": 1, "maxScore": 29, "minScore": 0}]}, {"key": "senior", "label": "Senior Phase (Grade 7-9)", "gradeSystem": [{"grade": "7", "points": 7, "maxScore": 100, "minScore": 80}, {"grade": "6", "points": 6, "maxScore": 79, "minScore": 70}, {"grade": "5", "points": 5, "maxScore": 69, "minScore": 60}, {"grade": "4", "points": 4, "maxScore": 59, "minScore": 50}, {"grade": "3", "points": 3, "maxScore": 49, "minScore": 40}, {"grade": "2", "points": 2, "maxScore": 39, "minScore": 30}, {"grade": "1", "points": 1, "maxScore": 29, "minScore": 0}]}, {"key": "further", "label": "Further Education (Grade 10-12)", "gradeSystem": [{"grade": "7", "points": 7, "maxScore": 100, "minScore": 80}, {"grade": "6", "points": 6, "maxScore": 79, "minScore": 70}, {"grade": "5", "points": 5, "maxScore": 69, "minScore": 60}, {"grade": "4", "points": 4, "maxScore": 59, "minScore": 50}, {"grade": "3", "points": 3, "maxScore": 49, "minScore": 40}, {"grade": "2", "points": 2, "maxScore": 39, "minScore": 30}, {"grade": "1", "points": 1, "maxScore": 29, "minScore": 0}]}], "examBoards": [{"name": "Department of Basic Education", "acronym": "DBE", "website": "https://www.education.gov.za"}, {"name": "Independent Examinations Board", "acronym": "IEB", "website": "https://www.ieb.co.za"}], "defaultCalendar": {"terms": [{"end": "03-31", "name": "Term 1", "start": "01-15"}, {"end": "06-30", "name": "Term 2", "start": "04-15"}, {"end": "09-30", "name": "Term 3", "start": "07-15"}, {"end": "12-15", "name": "Term 4", "start": "10-15"}], "yearEnd": "12-15", "yearStart": "01-15"}}'::jsonb,
'{"dateFormat": "DD/MM/YYYY", "timeFormat": "HH:mm", "timezone": "Africa/Johannesburg", "firstDayOfWeek": 0, "language": "en,af,zu,xh"}'::jsonb,
'{"smsEnabled": true, "whatsappEnabled": true, "defaultCountryCode": "+27"}'::jsonb)

ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  currency = EXCLUDED.currency,
  education = EXCLUDED.education,
  formats = EXCLUDED.formats,
  messaging = EXCLUDED.messaging,
  updated_at = now();

-- Fix RLS policies that still query org_users directly
-- Replace with helper functions to avoid recursion issues

-- Drop existing policies that query org_users directly
DO $$
BEGIN
  -- Organizations
  DROP POLICY IF EXISTS "Users can view their organization" ON public.organizations;
  DROP POLICY IF EXISTS "Org owners and admins can manage organizations" ON public.organizations;

  -- Tenants
  DROP POLICY IF EXISTS "Users can view their tenant" ON public.tenants;
  DROP POLICY IF EXISTS "Org users can manage tenants" ON public.tenants;

  -- Schools
  DROP POLICY IF EXISTS "Users can view schools in their tenant" ON public.schools;
  DROP POLICY IF EXISTS "Users can manage schools" ON public.schools;

  -- Profiles
  DROP POLICY IF EXISTS "Users can view profiles in their tenant" ON public.profiles;
  DROP POLICY IF EXISTS "Users can manage profiles in their tenant" ON public.profiles;

  -- Org users
  DROP POLICY IF EXISTS "Users can view org users in their organization" ON public.org_users;
  DROP POLICY IF EXISTS "Users can manage org users in their organization" ON public.org_users;

  -- User roles
  DROP POLICY IF EXISTS "Users can view roles in their tenant" ON public.user_roles;
  DROP POLICY IF EXISTS "Users can manage user roles in their tenant" ON public.user_roles;
END $$;

-- Organizations policies - use get_user_organizations helper
CREATE POLICY "Users can view their organization"
  ON public.organizations FOR SELECT
  USING (
    id IN (SELECT public.get_user_organizations(auth.uid()))
    OR id IN (
      SELECT organization_id FROM public.tenants
      WHERE id = public.get_user_tenant(auth.uid())
    )
  );

CREATE POLICY "Org owners and admins can manage organizations"
  ON public.organizations FOR ALL
  USING (
    id IN (SELECT public.get_user_organizations(auth.uid()))
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Tenants policies - use get_user_organizations helper
CREATE POLICY "Users can view their tenant"
  ON public.tenants FOR SELECT
  USING (
    organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    OR id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Org users can manage tenants"
  ON public.tenants FOR ALL
  USING (
    organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Schools policies - use get_user_organizations helper
CREATE POLICY "Users can view schools in their tenant"
  ON public.schools FOR SELECT
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR tenant_id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Users can manage schools"
  ON public.schools FOR ALL
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Profiles policies - use get_user_organizations helper
CREATE POLICY "Users can view profiles in their tenant"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR tenant_id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Users can manage profiles in their tenant"
  ON public.profiles FOR ALL
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- Org users policies - use get_user_organizations helper
CREATE POLICY "Users can view org users in their organization"
  ON public.org_users FOR SELECT
  USING (
    organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    OR user_id = auth.uid()
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

CREATE POLICY "Users can manage org users in their organization"
  ON public.org_users FOR ALL
  USING (
    public.is_org_admin(auth.uid(), organization_id)
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );

-- User roles policies - use get_user_organizations helper
CREATE POLICY "Users can view roles in their tenant"
  ON public.user_roles FOR SELECT
  USING (
    user_id = auth.uid()
    OR tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR tenant_id = public.get_user_tenant(auth.uid())
  );

CREATE POLICY "Users can manage user roles in their tenant"
  ON public.user_roles FOR ALL
  USING (
    tenant_id IN (
      SELECT id FROM public.tenants
      WHERE organization_id IN (SELECT public.get_user_organizations(auth.uid()))
    )
    OR public.has_role(auth.uid(), 'vendor'::app_role)
  );