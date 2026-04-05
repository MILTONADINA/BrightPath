-- Seed all 54 African countries into country_presets
-- Idempotent: uses ON CONFLICT to update existing rows and insert new ones

INSERT INTO country_presets (id, name, currency, timezone, education_system, academic_year_start, academic_year_end, grading_system)
VALUES
  -- North Africa
  ('DZ', 'Algeria',              'DZD', 'Africa/Algiers',        NULL,        9,    6,  '{}'),
  ('EG', 'Egypt',                'EGP', 'Africa/Cairo',          NULL,        9,    6,  '{}'),
  ('LY', 'Libya',                'LYD', 'Africa/Tripoli',        NULL,        9,    6,  '{}'),
  ('MA', 'Morocco',              'MAD', 'Africa/Casablanca',     NULL,        9,    6,  '{}'),
  ('SD', 'Sudan',                'SDG', 'Africa/Khartoum',       NULL,        9,    6,  '{}'),
  ('TN', 'Tunisia',              'TND', 'Africa/Tunis',          NULL,        9,    6,  '{}'),

  -- West Africa
  ('BJ', 'Benin',                'XOF', 'Africa/Porto-Novo',     NULL,       10,    7,  '{}'),
  ('BF', 'Burkina Faso',         'XOF', 'Africa/Ouagadougou',    NULL,       10,    7,  '{}'),
  ('CV', 'Cabo Verde',           'CVE', 'Atlantic/Cape_Verde',   NULL,        9,    7,  '{}'),
  ('CI', 'Côte d''Ivoire',       'XOF', 'Africa/Abidjan',       NULL,       10,    7,  '{}'),
  ('GM', 'Gambia',               'GMD', 'Africa/Banjul',         NULL,        9,    7,  '{}'),
  ('GH', 'Ghana',                'GHS', 'Africa/Accra',          '12-year',   9,    7,  '{}'),
  ('GN', 'Guinea',               'GNF', 'Africa/Conakry',        NULL,       10,    7,  '{}'),
  ('GW', 'Guinea-Bissau',        'XOF', 'Africa/Bissau',         NULL,       10,    7,  '{}'),
  ('LR', 'Liberia',              'LRD', 'Africa/Monrovia',       NULL,        9,    7,  '{}'),
  ('ML', 'Mali',                 'XOF', 'Africa/Bamako',         NULL,       10,    7,  '{}'),
  ('MR', 'Mauritania',           'MRU', 'Africa/Nouakchott',     NULL,       10,    7,  '{}'),
  ('NE', 'Niger',                'XOF', 'Africa/Niamey',         NULL,       10,    7,  '{}'),
  ('NG', 'Nigeria',              'NGN', 'Africa/Lagos',          '6-3-3-4',   9,    7,  '{}'),
  ('SN', 'Senegal',              'XOF', 'Africa/Dakar',          NULL,       10,    7,  '{}'),
  ('SL', 'Sierra Leone',         'SLL', 'Africa/Freetown',       NULL,        9,    7,  '{}'),
  ('TG', 'Togo',                 'XOF', 'Africa/Lome',           NULL,       10,    7,  '{}'),

  -- East Africa
  ('BI', 'Burundi',              'BIF', 'Africa/Bujumbura',      NULL,        9,    7,  '{}'),
  ('KM', 'Comoros',              'KMF', 'Indian/Comoro',         NULL,        9,    7,  '{}'),
  ('DJ', 'Djibouti',             'DJF', 'Africa/Djibouti',       NULL,       10,    7,  '{}'),
  ('ER', 'Eritrea',              'ERN', 'Africa/Asmara',         NULL,        9,    7,  '{}'),
  ('ET', 'Ethiopia',             'ETB', 'Africa/Addis_Ababa',    '8-2-2',     9,    7,  '{}'),
  ('KE', 'Kenya',                'KES', 'Africa/Nairobi',        'CBC',       1,   12,  '{}'),
  ('MG', 'Madagascar',           'MGA', 'Indian/Antananarivo',   NULL,       10,    7,  '{}'),
  ('MW', 'Malawi',               'MWK', 'Africa/Blantyre',       '8-4',       9,    7,  '{}'),
  ('MU', 'Mauritius',            'MUR', 'Indian/Mauritius',      NULL,        1,   12,  '{}'),
  ('MZ', 'Mozambique',           'MZN', 'Africa/Maputo',         NULL,        2,   12,  '{}'),
  ('RW', 'Rwanda',               'RWF', 'Africa/Kigali',         'CBC',       1,   12,  '{}'),
  ('SC', 'Seychelles',           'SCR', 'Indian/Mahe',           NULL,        1,   12,  '{}'),
  ('SO', 'Somalia',              'SOS', 'Africa/Mogadishu',      NULL,        9,    6,  '{}'),
  ('SS', 'South Sudan',          'SSP', 'Africa/Juba',           NULL,        2,   12,  '{}'),
  ('TZ', 'Tanzania',             'TZS', 'Africa/Dar_es_Salaam',  '2-7-4-2-3+', 1,  12,  '{}'),
  ('UG', 'Uganda',               'UGX', 'Africa/Kampala',        NULL,        2,   12,  '{}'),

  -- Central Africa
  ('CM', 'Cameroon',             'XAF', 'Africa/Douala',         NULL,        9,    7,  '{}'),
  ('CF', 'Central African Republic', 'XAF', 'Africa/Bangui',     NULL,       10,    7,  '{}'),
  ('TD', 'Chad',                 'XAF', 'Africa/Ndjamena',       NULL,       10,    7,  '{}'),
  ('CG', 'Congo',                'XAF', 'Africa/Brazzaville',    NULL,       10,    7,  '{}'),
  ('CD', 'Congo (DRC)',          'CDF', 'Africa/Kinshasa',       NULL,        9,    7,  '{}'),
  ('GQ', 'Equatorial Guinea',    'XAF', 'Africa/Malabo',         NULL,        9,    7,  '{}'),
  ('GA', 'Gabon',                'XAF', 'Africa/Libreville',     NULL,       10,    7,  '{}'),
  ('ST', 'São Tomé and Príncipe','STN', 'Africa/Sao_Tome',       NULL,        9,    7,  '{}'),

  -- Southern Africa
  ('AO', 'Angola',               'AOA', 'Africa/Luanda',         NULL,        2,   12,  '{}'),
  ('BW', 'Botswana',             'BWP', 'Africa/Gaborone',       NULL,        1,   12,  '{}'),
  ('SZ', 'Eswatini',             'SZL', 'Africa/Mbabane',        NULL,        1,   12,  '{}'),
  ('LS', 'Lesotho',              'LSL', 'Africa/Maseru',         NULL,        1,   12,  '{}'),
  ('NA', 'Namibia',              'NAD', 'Africa/Windhoek',       NULL,        1,   12,  '{}'),
  ('ZA', 'South Africa',         'ZAR', 'Africa/Johannesburg',   'CAPS',      1,   12,  '{}'),
  ('ZM', 'Zambia',               'ZMW', 'Africa/Lusaka',         NULL,        1,   12,  '{}'),
  ('ZW', 'Zimbabwe',             'ZWL', 'Africa/Harare',         'ZIMSEC',    1,   12,  '{}')

ON CONFLICT (id) DO UPDATE SET
  name             = EXCLUDED.name,
  currency         = EXCLUDED.currency,
  timezone         = EXCLUDED.timezone,
  education_system = COALESCE(EXCLUDED.education_system, country_presets.education_system),
  academic_year_start = COALESCE(EXCLUDED.academic_year_start, country_presets.academic_year_start),
  academic_year_end   = COALESCE(EXCLUDED.academic_year_end, country_presets.academic_year_end),
  grading_system   = COALESCE(EXCLUDED.grading_system, country_presets.grading_system);
