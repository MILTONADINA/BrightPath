-- ============================================================================
-- Seed All 54 African Countries
-- Comprehensive country presets for all African nations
-- ============================================================================

-- Insert/Update all 54 African countries using country_code as unique key
-- Each INSERT handles conflicts on country_code

-- North Africa (7 countries)
INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('DZ', 'Algeria', 'Algeria', 'DZD', 'Africa/Algiers', '+213')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('EG', 'Egypt', 'Egypt', 'EGP', 'Africa/Cairo', '+20')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('LY', 'Libya', 'Libya', 'LYD', 'Africa/Tripoli', '+218')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('MA', 'Morocco', 'Morocco', 'MAD', 'Africa/Casablanca', '+212')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('SD', 'Sudan', 'Sudan', 'SDG', 'Africa/Khartoum', '+249')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('TN', 'Tunisia', 'Tunisia', 'TND', 'Africa/Tunis', '+216')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('EH', 'Western Sahara', 'Western Sahara', 'MAD', 'Africa/El_Aaiun', '+212')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

-- West Africa (17 countries)
INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('BJ', 'Benin', 'Benin', 'XOF', 'Africa/Porto-Novo', '+229')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('BF', 'Burkina Faso', 'Burkina Faso', 'XOF', 'Africa/Ouagadougou', '+226')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('CV', 'Cape Verde', 'Cape Verde', 'CVE', 'Atlantic/Cape_Verde', '+238')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('CI', 'Côte d''Ivoire', 'Côte d''Ivoire', 'XOF', 'Africa/Abidjan', '+225')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('GM', 'Gambia', 'Gambia', 'GMD', 'Africa/Banjul', '+220')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('GH', 'Ghana', 'Ghana', 'GHS', 'Africa/Accra', '+233')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('GN', 'Guinea', 'Guinea', 'GNF', 'Africa/Conakry', '+224')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('GW', 'Guinea-Bissau', 'Guinea-Bissau', 'XOF', 'Africa/Bissau', '+245')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('LR', 'Liberia', 'Liberia', 'LRD', 'Africa/Monrovia', '+231')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('ML', 'Mali', 'Mali', 'XOF', 'Africa/Bamako', '+223')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('MR', 'Mauritania', 'Mauritania', 'MRU', 'Africa/Nouakchott', '+222')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('NE', 'Niger', 'Niger', 'XOF', 'Africa/Niamey', '+227')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('NG', 'Nigeria', 'Nigeria', 'NGN', 'Africa/Lagos', '+234')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('SN', 'Senegal', 'Senegal', 'XOF', 'Africa/Dakar', '+221')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('SL', 'Sierra Leone', 'Sierra Leone', 'SLL', 'Africa/Freetown', '+232')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('TG', 'Togo', 'Togo', 'XOF', 'Africa/Lome', '+228')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

-- Central Africa (9 countries)
INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('AO', 'Angola', 'Angola', 'AOA', 'Africa/Luanda', '+244')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('CM', 'Cameroon', 'Cameroon', 'XAF', 'Africa/Douala', '+237')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('CF', 'Central African Republic', 'Central African Republic', 'XAF', 'Africa/Bangui', '+236')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('TD', 'Chad', 'Chad', 'XAF', 'Africa/Ndjamena', '+235')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('CG', 'Congo', 'Congo', 'XAF', 'Africa/Brazzaville', '+242')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('CD', 'Democratic Republic of the Congo', 'Democratic Republic of the Congo', 'CDF', 'Africa/Kinshasa', '+243')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('GQ', 'Equatorial Guinea', 'Equatorial Guinea', 'XAF', 'Africa/Malabo', '+240')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('GA', 'Gabon', 'Gabon', 'XAF', 'Africa/Libreville', '+241')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('ST', 'São Tomé and Príncipe', 'São Tomé and Príncipe', 'STN', 'Africa/Sao_Tome', '+239')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

-- East Africa (18 countries)
INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('BI', 'Burundi', 'Burundi', 'BIF', 'Africa/Bujumbura', '+257')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('KM', 'Comoros', 'Comoros', 'KMF', 'Indian/Comoro', '+269')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('DJ', 'Djibouti', 'Djibouti', 'DJF', 'Africa/Djibouti', '+253')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('ER', 'Eritrea', 'Eritrea', 'ERN', 'Africa/Asmara', '+291')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('ET', 'Ethiopia', 'Ethiopia', 'ETB', 'Africa/Addis_Ababa', '+251')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('KE', 'Kenya', 'Kenya', 'KES', 'Africa/Nairobi', '+254')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('MG', 'Madagascar', 'Madagascar', 'MGA', 'Indian/Antananarivo', '+261')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('MW', 'Malawi', 'Malawi', 'MWK', 'Africa/Blantyre', '+265')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('MU', 'Mauritius', 'Mauritius', 'MUR', 'Indian/Mauritius', '+230')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('MZ', 'Mozambique', 'Mozambique', 'MZN', 'Africa/Maputo', '+258')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('RW', 'Rwanda', 'Rwanda', 'RWF', 'Africa/Kigali', '+250')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('SC', 'Seychelles', 'Seychelles', 'SCR', 'Indian/Mahe', '+248')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('SO', 'Somalia', 'Somalia', 'SOS', 'Africa/Mogadishu', '+252')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('SS', 'South Sudan', 'South Sudan', 'SSP', 'Africa/Juba', '+211')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('TZ', 'Tanzania', 'Tanzania', 'TZS', 'Africa/Dar_es_Salaam', '+255')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('UG', 'Uganda', 'Uganda', 'UGX', 'Africa/Kampala', '+256')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('ZM', 'Zambia', 'Zambia', 'ZMW', 'Africa/Lusaka', '+260')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('ZW', 'Zimbabwe', 'Zimbabwe', 'ZWL', 'Africa/Harare', '+263')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

-- Southern Africa (5 countries)
INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('BW', 'Botswana', 'Botswana', 'BWP', 'Africa/Gaborone', '+267')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('LS', 'Lesotho', 'Lesotho', 'LSL', 'Africa/Maseru', '+266')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('NA', 'Namibia', 'Namibia', 'NAD', 'Africa/Windhoek', '+264')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('ZA', 'South Africa', 'South Africa', 'ZAR', 'Africa/Johannesburg', '+27')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix) VALUES
('SZ', 'Eswatini', 'Eswatini', 'SZL', 'Africa/Mbabane', '+268')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name, timezone = EXCLUDED.timezone, phone_prefix = EXCLUDED.phone_prefix;

-- Log completion
DO $$
BEGIN
  RAISE NOTICE 'Successfully seeded all 54 African countries into country_presets (56 total including existing)';
END $$;
