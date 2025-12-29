// Comprehensive mapping of all 54 African countries to their timezone and currency
// This ensures auto-population of country-specific presets during signup

export interface CountryMapping {
  code: string;
  name: string;
  currency: string;
  timezone: string;
}

export const AFRICAN_COUNTRY_MAPPINGS: Record<string, CountryMapping> = {
  DZ: { code: "DZ", name: "Algeria", currency: "DZD", timezone: "Africa/Algiers" },
  AO: { code: "AO", name: "Angola", currency: "AOA", timezone: "Africa/Luanda" },
  BJ: { code: "BJ", name: "Benin", currency: "XOF", timezone: "Africa/Porto-Novo" },
  BW: { code: "BW", name: "Botswana", currency: "BWP", timezone: "Africa/Gaborone" },
  BF: { code: "BF", name: "Burkina Faso", currency: "XOF", timezone: "Africa/Ouagadougou" },
  BI: { code: "BI", name: "Burundi", currency: "BIF", timezone: "Africa/Bujumbura" },
  CV: { code: "CV", name: "Cabo Verde", currency: "CVE", timezone: "Atlantic/Cape_Verde" },
  CM: { code: "CM", name: "Cameroon", currency: "XAF", timezone: "Africa/Douala" },
  CF: { code: "CF", name: "Central African Republic", currency: "XAF", timezone: "Africa/Bangui" },
  TD: { code: "TD", name: "Chad", currency: "XAF", timezone: "Africa/Ndjamena" },
  KM: { code: "KM", name: "Comoros", currency: "KMF", timezone: "Indian/Comoro" },
  CG: { code: "CG", name: "Congo", currency: "XAF", timezone: "Africa/Brazzaville" },
  CD: { code: "CD", name: "Congo (DRC)", currency: "CDF", timezone: "Africa/Kinshasa" },
  CI: { code: "CI", name: "Côte d'Ivoire", currency: "XOF", timezone: "Africa/Abidjan" },
  DJ: { code: "DJ", name: "Djibouti", currency: "DJF", timezone: "Africa/Djibouti" },
  EG: { code: "EG", name: "Egypt", currency: "EGP", timezone: "Africa/Cairo" },
  GQ: { code: "GQ", name: "Equatorial Guinea", currency: "XAF", timezone: "Africa/Malabo" },
  ER: { code: "ER", name: "Eritrea", currency: "ERN", timezone: "Africa/Asmara" },
  SZ: { code: "SZ", name: "Eswatini", currency: "SZL", timezone: "Africa/Mbabane" },
  ET: { code: "ET", name: "Ethiopia", currency: "ETB", timezone: "Africa/Addis_Ababa" },
  GA: { code: "GA", name: "Gabon", currency: "XAF", timezone: "Africa/Libreville" },
  GM: { code: "GM", name: "Gambia", currency: "GMD", timezone: "Africa/Banjul" },
  GH: { code: "GH", name: "Ghana", currency: "GHS", timezone: "Africa/Accra" },
  GN: { code: "GN", name: "Guinea", currency: "GNF", timezone: "Africa/Conakry" },
  GW: { code: "GW", name: "Guinea-Bissau", currency: "XOF", timezone: "Africa/Bissau" },
  KE: { code: "KE", name: "Kenya", currency: "KES", timezone: "Africa/Nairobi" },
  LS: { code: "LS", name: "Lesotho", currency: "LSL", timezone: "Africa/Maseru" },
  LR: { code: "LR", name: "Liberia", currency: "LRD", timezone: "Africa/Monrovia" },
  LY: { code: "LY", name: "Libya", currency: "LYD", timezone: "Africa/Tripoli" },
  MG: { code: "MG", name: "Madagascar", currency: "MGA", timezone: "Indian/Antananarivo" },
  MW: { code: "MW", name: "Malawi", currency: "MWK", timezone: "Africa/Blantyre" },
  ML: { code: "ML", name: "Mali", currency: "XOF", timezone: "Africa/Bamako" },
  MR: { code: "MR", name: "Mauritania", currency: "MRU", timezone: "Africa/Nouakchott" },
  MU: { code: "MU", name: "Mauritius", currency: "MUR", timezone: "Indian/Mauritius" },
  MA: { code: "MA", name: "Morocco", currency: "MAD", timezone: "Africa/Casablanca" },
  MZ: { code: "MZ", name: "Mozambique", currency: "MZN", timezone: "Africa/Maputo" },
  NA: { code: "NA", name: "Namibia", currency: "NAD", timezone: "Africa/Windhoek" },
  NE: { code: "NE", name: "Niger", currency: "XOF", timezone: "Africa/Niamey" },
  NG: { code: "NG", name: "Nigeria", currency: "NGN", timezone: "Africa/Lagos" },
  RW: { code: "RW", name: "Rwanda", currency: "RWF", timezone: "Africa/Kigali" },
  ST: { code: "ST", name: "São Tomé and Príncipe", currency: "STN", timezone: "Africa/Sao_Tome" },
  SN: { code: "SN", name: "Senegal", currency: "XOF", timezone: "Africa/Dakar" },
  SC: { code: "SC", name: "Seychelles", currency: "SCR", timezone: "Indian/Mahe" },
  SL: { code: "SL", name: "Sierra Leone", currency: "SLL", timezone: "Africa/Freetown" },
  SO: { code: "SO", name: "Somalia", currency: "SOS", timezone: "Africa/Mogadishu" },
  ZA: { code: "ZA", name: "South Africa", currency: "ZAR", timezone: "Africa/Johannesburg" },
  SS: { code: "SS", name: "South Sudan", currency: "SSP", timezone: "Africa/Juba" },
  SD: { code: "SD", name: "Sudan", currency: "SDG", timezone: "Africa/Khartoum" },
  TZ: { code: "TZ", name: "Tanzania", currency: "TZS", timezone: "Africa/Dar_es_Salaam" },
  TG: { code: "TG", name: "Togo", currency: "XOF", timezone: "Africa/Lome" },
  TN: { code: "TN", name: "Tunisia", currency: "TND", timezone: "Africa/Tunis" },
  UG: { code: "UG", name: "Uganda", currency: "UGX", timezone: "Africa/Kampala" },
  ZM: { code: "ZM", name: "Zambia", currency: "ZMW", timezone: "Africa/Lusaka" },
  ZW: { code: "ZW", name: "Zimbabwe", currency: "ZWL", timezone: "Africa/Harare" },
  
  // Non-African countries (for completeness)
  US: { code: "US", name: "United States", currency: "USD", timezone: "America/New_York" },
  GB: { code: "GB", name: "United Kingdom", currency: "GBP", timezone: "Europe/London" },
};

// Helper function to get country preset by code
export function getCountryPreset(countryCode: string): CountryMapping | null {
  return AFRICAN_COUNTRY_MAPPINGS[countryCode] || null;
}

// Helper function to get currency by country code
export function getCurrencyForCountry(countryCode: string): string {
  return AFRICAN_COUNTRY_MAPPINGS[countryCode]?.currency || "USD";
}

// Helper function to get timezone by country code
export function getTimezoneForCountry(countryCode: string): string {
  return AFRICAN_COUNTRY_MAPPINGS[countryCode]?.timezone || "Africa/Nairobi";
}

// Get all available country codes
export function getAllCountryCodes(): string[] {
  return Object.keys(AFRICAN_COUNTRY_MAPPINGS);
}

// Validate if country code exists in mappings
export function isValidCountryCode(code: string): boolean {
  return code in AFRICAN_COUNTRY_MAPPINGS;
}
