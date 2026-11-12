/**
 * Country vocabulary for the in-product claims check (feature 08 FR-007,
 * INV-TRUTH-028, INV-TRUTH-042).
 *
 * Copied from backend/src/cohort-profiles/african-countries.ts (the backend
 * source of the claims projection's country cells). Apps never import across
 * each other, so the list is duplicated here; FR-007.in-product-claims.test.ts
 * pins its size and codes. Inclusion is NOT an availability claim:
 * availability comes only from an EVIDENCED cell of the reviewed artifact.
 */
export interface ClaimVocabularyEntry {
  /** Artifact dimension: 'country', 'locale' or 'provider'. */
  readonly dimension: string;
  /** Artifact subject (ISO 3166-1 alpha-2, ISO 639-1 or provider slug). */
  readonly subject: string;
  /** Canonical name, then every alias a copy text may use for it. */
  readonly names: readonly string[];
}

const c = (subject: string, ...names: string[]): ClaimVocabularyEntry => ({
  dimension: 'country',
  subject,
  names,
});

export const COUNTRY_VOCABULARY: readonly ClaimVocabularyEntry[] = Object.freeze([
  c('DZ', 'Algeria'),
  c('AO', 'Angola'),
  c('BJ', 'Benin'),
  c('BW', 'Botswana'),
  c('BF', 'Burkina Faso'),
  c('BI', 'Burundi'),
  c('CV', 'Cabo Verde', 'Cape Verde'),
  c('CM', 'Cameroon'),
  c('CF', 'Central African Republic'),
  c('TD', 'Chad'),
  c('KM', 'Comoros'),
  c('CG', 'Republic of the Congo', 'Congo-Brazzaville'),
  c('CD', 'Democratic Republic of the Congo', 'DR Congo', 'DRC', 'Congo-Kinshasa'),
  c('CI', "Côte d'Ivoire", "Cote d'Ivoire", 'Ivory Coast'),
  c('DJ', 'Djibouti'),
  c('EG', 'Egypt'),
  c('GQ', 'Equatorial Guinea'),
  c('ER', 'Eritrea'),
  c('SZ', 'Eswatini', 'Swaziland'),
  c('ET', 'Ethiopia'),
  c('GA', 'Gabon'),
  c('GM', 'Gambia', 'The Gambia'),
  c('GH', 'Ghana'),
  c('GN', 'Guinea'),
  c('GW', 'Guinea-Bissau'),
  c('KE', 'Kenya'),
  c('LS', 'Lesotho'),
  c('LR', 'Liberia'),
  c('LY', 'Libya'),
  c('MG', 'Madagascar'),
  c('MW', 'Malawi'),
  c('ML', 'Mali'),
  c('MR', 'Mauritania'),
  c('MU', 'Mauritius'),
  c('MA', 'Morocco'),
  c('MZ', 'Mozambique'),
  c('NA', 'Namibia'),
  c('NE', 'Niger'),
  c('NG', 'Nigeria'),
  c('RW', 'Rwanda'),
  c('ST', 'São Tomé and Príncipe', 'Sao Tome and Principe'),
  c('SN', 'Senegal'),
  c('SC', 'Seychelles'),
  c('SL', 'Sierra Leone'),
  c('SO', 'Somalia'),
  c('ZA', 'South Africa'),
  c('SS', 'South Sudan'),
  c('SD', 'Sudan'),
  c('TZ', 'Tanzania'),
  c('TG', 'Togo'),
  c('TN', 'Tunisia'),
  c('UG', 'Uganda'),
  c('ZM', 'Zambia'),
  c('ZW', 'Zimbabwe'),
]);
