/**
 * Comprehensive list of all 54 African countries with their currencies and timezones
 */

export const AFRICAN_COUNTRIES = [
  // North Africa
  { code: "DZ", name: "Algeria", currency: "DZD", currencyName: "Algerian Dinar", timezone: "Africa/Algiers", region: "North Africa", phoneCode: "+213" },
  { code: "EG", name: "Egypt", currency: "EGP", currencyName: "Egyptian Pound", timezone: "Africa/Cairo", region: "North Africa", phoneCode: "+20" },
  { code: "LY", name: "Libya", currency: "LYD", currencyName: "Libyan Dinar", timezone: "Africa/Tripoli", region: "North Africa", phoneCode: "+218" },
  { code: "MA", name: "Morocco", currency: "MAD", currencyName: "Moroccan Dirham", timezone: "Africa/Casablanca", region: "North Africa", phoneCode: "+212" },
  { code: "SD", name: "Sudan", currency: "SDG", currencyName: "Sudanese Pound", timezone: "Africa/Khartoum", region: "North Africa", phoneCode: "+249" },
  { code: "TN", name: "Tunisia", currency: "TND", currencyName: "Tunisian Dinar", timezone: "Africa/Tunis", region: "North Africa", phoneCode: "+216" },
  { code: "EH", name: "Western Sahara", currency: "MAD", currencyName: "Moroccan Dirham", timezone: "Africa/El_Aaiun", region: "North Africa", phoneCode: "+212" },

  // West Africa
  { code: "BJ", name: "Benin", currency: "XOF", currencyName: "West African CFA Franc", timezone: "Africa/Porto-Novo", region: "West Africa", phoneCode: "+229" },
  { code: "BF", name: "Burkina Faso", currency: "XOF", currencyName: "West African CFA Franc", timezone: "Africa/Ouagadougou", region: "West Africa", phoneCode: "+226" },
  { code: "CV", name: "Cape Verde", currency: "CVE", currencyName: "Cape Verdean Escudo", timezone: "Atlantic/Cape_Verde", region: "West Africa", phoneCode: "+238" },
  { code: "CI", name: "Côte d'Ivoire", currency: "XOF", currencyName: "West African CFA Franc", timezone: "Africa/Abidjan", region: "West Africa", phoneCode: "+225" },
  { code: "GM", name: "Gambia", currency: "GMD", currencyName: "Gambian Dalasi", timezone: "Africa/Banjul", region: "West Africa", phoneCode: "+220" },
  { code: "GH", name: "Ghana", currency: "GHS", currencyName: "Ghanaian Cedi", timezone: "Africa/Accra", region: "West Africa", phoneCode: "+233" },
  { code: "GN", name: "Guinea", currency: "GNF", currencyName: "Guinean Franc", timezone: "Africa/Conakry", region: "West Africa", phoneCode: "+224" },
  { code: "GW", name: "Guinea-Bissau", currency: "XOF", currencyName: "West African CFA Franc", timezone: "Africa/Bissau", region: "West Africa", phoneCode: "+245" },
  { code: "LR", name: "Liberia", currency: "LRD", currencyName: "Liberian Dollar", timezone: "Africa/Monrovia", region: "West Africa", phoneCode: "+231" },
  { code: "ML", name: "Mali", currency: "XOF", currencyName: "West African CFA Franc", timezone: "Africa/Bamako", region: "West Africa", phoneCode: "+223" },
  { code: "MR", name: "Mauritania", currency: "MRU", currencyName: "Mauritanian Ouguiya", timezone: "Africa/Nouakchott", region: "West Africa", phoneCode: "+222" },
  { code: "NE", name: "Niger", currency: "XOF", currencyName: "West African CFA Franc", timezone: "Africa/Niamey", region: "West Africa", phoneCode: "+234" },
  { code: "NG", name: "Nigeria", currency: "NGN", currencyName: "Nigerian Naira", timezone: "Africa/Lagos", region: "West Africa", phoneCode: "+234" },
  { code: "SN", name: "Senegal", currency: "XOF", currencyName: "West African CFA Franc", timezone: "Africa/Dakar", region: "West Africa", phoneCode: "+221" },
  { code: "SL", name: "Sierra Leone", currency: "SLL", currencyName: "Sierra Leonean Leone", timezone: "Africa/Freetown", region: "West Africa", phoneCode: "+232" },
  { code: "TG", name: "Togo", currency: "XOF", currencyName: "West African CFA Franc", timezone: "Africa/Lome", region: "West Africa", phoneCode: "+228" },

  // Central Africa
  { code: "AO", name: "Angola", currency: "AOA", currencyName: "Angolan Kwanza", timezone: "Africa/Luanda", region: "Central Africa", phoneCode: "+244" },
  { code: "CM", name: "Cameroon", currency: "XAF", currencyName: "Central African CFA Franc", timezone: "Africa/Douala", region: "Central Africa", phoneCode: "+237" },
  { code: "CF", name: "Central African Republic", currency: "XAF", currencyName: "Central African CFA Franc", timezone: "Africa/Bangui", region: "Central Africa", phoneCode: "+236" },
  { code: "TD", name: "Chad", currency: "XAF", currencyName: "Central African CFA Franc", timezone: "Africa/Ndjamena", region: "Central Africa", phoneCode: "+235" },
  { code: "CG", name: "Congo", currency: "XAF", currencyName: "Central African CFA Franc", timezone: "Africa/Brazzaville", region: "Central Africa", phoneCode: "+242" },
  { code: "CD", name: "Democratic Republic of the Congo", currency: "CDF", currencyName: "Congolese Franc", timezone: "Africa/Kinshasa", region: "Central Africa", phoneCode: "+243" },
  { code: "GQ", name: "Equatorial Guinea", currency: "XAF", currencyName: "Central African CFA Franc", timezone: "Africa/Malabo", region: "Central Africa", phoneCode: "+240" },
  { code: "GA", name: "Gabon", currency: "XAF", currencyName: "Central African CFA Franc", timezone: "Africa/Libreville", region: "Central Africa", phoneCode: "+241" },
  { code: "ST", name: "São Tomé and Príncipe", currency: "STN", currencyName: "São Tomé and Príncipe Dobra", timezone: "Africa/Sao_Tome", region: "Central Africa", phoneCode: "+239" },

  // East Africa
  { code: "BI", name: "Burundi", currency: "BIF", currencyName: "Burundian Franc", timezone: "Africa/Bujumbura", region: "East Africa", phoneCode: "+257" },
  { code: "KM", name: "Comoros", currency: "KMF", currencyName: "Comorian Franc", timezone: "Indian/Comoro", region: "East Africa", phoneCode: "+269" },
  { code: "DJ", name: "Djibouti", currency: "DJF", currencyName: "Djiboutian Franc", timezone: "Africa/Djibouti", region: "East Africa", phoneCode: "+253" },
  { code: "ER", name: "Eritrea", currency: "ERN", currencyName: "Eritrean Nakfa", timezone: "Africa/Asmara", region: "East Africa", phoneCode: "+291" },
  { code: "ET", name: "Ethiopia", currency: "ETB", currencyName: "Ethiopian Birr", timezone: "Africa/Addis_Ababa", region: "East Africa", phoneCode: "+251" },
  { code: "KE", name: "Kenya", currency: "KES", currencyName: "Kenyan Shilling", timezone: "Africa/Nairobi", region: "East Africa", phoneCode: "+254" },
  { code: "MG", name: "Madagascar", currency: "MGA", currencyName: "Malagasy Ariary", timezone: "Indian/Antananarivo", region: "East Africa", phoneCode: "+261" },
  { code: "MW", name: "Malawi", currency: "MWK", currencyName: "Malawian Kwacha", timezone: "Africa/Blantyre", region: "East Africa", phoneCode: "+265" },
  { code: "MU", name: "Mauritius", currency: "MUR", currencyName: "Mauritian Rupee", timezone: "Indian/Mauritius", region: "East Africa", phoneCode: "+230" },
  { code: "MZ", name: "Mozambique", currency: "MZN", currencyName: "Mozambican Metical", timezone: "Africa/Maputo", region: "East Africa", phoneCode: "+258" },
  { code: "RW", name: "Rwanda", currency: "RWF", currencyName: "Rwandan Franc", timezone: "Africa/Kigali", region: "East Africa", phoneCode: "+250" },
  { code: "SC", name: "Seychelles", currency: "SCR", currencyName: "Seychellois Rupee", timezone: "Indian/Mahe", region: "East Africa", phoneCode: "+248" },
  { code: "SO", name: "Somalia", currency: "SOS", currencyName: "Somali Shilling", timezone: "Africa/Mogadishu", region: "East Africa", phoneCode: "+252" },
  { code: "SS", name: "South Sudan", currency: "SSP", currencyName: "South Sudanese Pound", timezone: "Africa/Juba", region: "East Africa", phoneCode: "+211" },
  { code: "TZ", name: "Tanzania", currency: "TZS", currencyName: "Tanzanian Shilling", timezone: "Africa/Dar_es_Salaam", region: "East Africa", phoneCode: "+255" },
  { code: "UG", name: "Uganda", currency: "UGX", currencyName: "Ugandan Shilling", timezone: "Africa/Kampala", region: "East Africa", phoneCode: "+256" },
  { code: "ZM", name: "Zambia", currency: "ZMW", currencyName: "Zambian Kwacha", timezone: "Africa/Lusaka", region: "East Africa", phoneCode: "+260" },
  { code: "ZW", name: "Zimbabwe", currency: "ZWL", currencyName: "Zimbabwean Dollar", timezone: "Africa/Harare", region: "East Africa", phoneCode: "+263" },

  // Southern Africa
  { code: "BW", name: "Botswana", currency: "BWP", currencyName: "Botswana Pula", timezone: "Africa/Gaborone", region: "Southern Africa", phoneCode: "+267" },
  { code: "LS", name: "Lesotho", currency: "LSL", currencyName: "Lesotho Loti", timezone: "Africa/Maseru", region: "Southern Africa", phoneCode: "+266" },
  { code: "NA", name: "Namibia", currency: "NAD", currencyName: "Namibian Dollar", timezone: "Africa/Windhoek", region: "Southern Africa", phoneCode: "+264" },
  { code: "ZA", name: "South Africa", currency: "ZAR", currencyName: "South African Rand", timezone: "Africa/Johannesburg", region: "Southern Africa", phoneCode: "+27" },
  { code: "SZ", name: "Eswatini", currency: "SZL", currencyName: "Eswatini Lilangeni", timezone: "Africa/Mbabane", region: "Southern Africa", phoneCode: "+268" },
] as const;

export const AFRICAN_CURRENCIES = Object.values(
  AFRICAN_COUNTRIES.reduce((acc, country) => {
    if (!acc[country.currency]) {
      acc[country.currency] = {
        code: country.currency,
        name: country.currencyName,
        countries: [],
      };
    }
    acc[country.currency].countries.push(country.name);
    return acc;
  }, {} as Record<string, { code: string; name: string; countries: string[] }>)
).sort((a, b) => a.code.localeCompare(b.code));

export const AFRICAN_TIMEZONES = AFRICAN_COUNTRIES.map(country => ({
  value: country.timezone,
  label: `${country.name} (${country.timezone})`,
  region: country.region
})).filter((tz, index, self) =>
  index === self.findIndex(t => t.value === tz.value)
).sort((a, b) => a.label.localeCompare(b.label));

export const AFRICAN_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "ar", name: "Arabic" },
  { code: "fr", name: "French" },
  { code: "pt", name: "Portuguese" },
  { code: "sw", name: "Swahili" },
  { code: "am", name: "Amharic" },
  { code: "ha", name: "Hausa" },
  { code: "yo", name: "Yoruba" },
  { code: "ig", name: "Igbo" },
  { code: "zu", name: "Zulu" },
  { code: "xh", name: "Xhosa" },
  { code: "af", name: "Afrikaans" },
  { code: "so", name: "Somali" },
  { code: "mg", name: "Malagasy" },
] as const;
