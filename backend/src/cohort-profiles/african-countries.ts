/**
 * The 54 African countries that stay in engineering scope whatever the release
 * profile enables (feature 08 FR-001, BP-BLUEPRINT-0022-001). Inclusion here is
 * NOT an availability claim; availability comes only from an evidenced cell.
 * `aliases` are other names a public text may use for the same country.
 */
export interface AfricanCountry {
  readonly code: string;
  readonly name: string;
  readonly aliases: readonly string[];
}

const c = (
  code: string,
  name: string,
  ...aliases: string[]
): AfricanCountry => ({
  code,
  name,
  aliases,
});

export const AFRICAN_COUNTRIES: readonly AfricanCountry[] = Object.freeze([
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
  c(
    'CD',
    'Democratic Republic of the Congo',
    'DR Congo',
    'DRC',
    'Congo-Kinshasa',
  ),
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
