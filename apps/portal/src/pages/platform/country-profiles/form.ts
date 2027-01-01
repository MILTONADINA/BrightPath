/** The proposal form and its translation to the wire content. */
import type { ProfileContent } from './api';

export const COUNTRY_CODES = (
  'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG ' +
  'MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW'
).split(' ');
export const INSTITUTION_TYPES = ['pre_primary', 'primary', 'secondary', 'college', 'polytechnic', 'tvet', 'university'];
export const SCRIPTS = ['Latn', 'Arab', 'Ethi', 'Tfng', 'Nkoo', 'Vaii'];
export const LABEL_SETS = ['FAMILY_RELATIONSHIP', 'RELIGION', 'GENDER', 'DISABILITY'];
export const CLAIMS = [
  'institution_types',
  'locales',
  'scripts',
  'direction',
  'timezone_policy',
  'calendar_policy',
  'phone_rules',
  'address_rules',
  'name_rules',
  'label_sets',
  'currencies',
  'device_envelope',
] as const;

export const EMPTY_FORM = {
  code: '',
  version: '1',
  institutionTypes: [] as string[],
  locales: '',
  scripts: [] as string[],
  direction: 'LTR',
  timezonePolicy: '',
  calendarPolicy: '',
  callingCode: '',
  trunkPrefix: '',
  nationalLengths: '',
  leadingDigits: '',
  displayGroups: '',
  phoneExample: '',
  addressMinLines: '1',
  addressMaxLines: '6',
  addressLineLength: '200',
  nameMaxLength: '1000',
  labelSets: [] as string[],
  currencies: '',
  deviceEnvelope: '',
  evidence: {} as Record<string, string>,
};
export type ProfileForm = typeof EMPTY_FORM;

const list = (text: string) => text.split(',').map((s) => s.trim()).filter(Boolean);
const numbers = (text: string) => list(text).map(Number);
const policy = (text: string) => (text.trim() ? { description: text.trim() } : {});

export function toContent(f: ProfileForm): ProfileContent {
  return {
    version: Number(f.version),
    institution_types: f.institutionTypes,
    locales: list(f.locales),
    scripts: f.scripts,
    direction: f.direction,
    timezone_policy: policy(f.timezonePolicy),
    calendar_policy: policy(f.calendarPolicy),
    rules: {
      phone: {
        rule_id: `${f.code}-PHONE-${f.version}`,
        calling_code: f.callingCode,
        trunk_prefix: f.trunkPrefix,
        national_number_lengths: numbers(f.nationalLengths),
        leading_digits: list(f.leadingDigits),
        display_groups: numbers(f.displayGroups),
        example: f.phoneExample,
      },
      address: {
        rule_id: `${f.code}-ADDRESS-${f.version}`,
        min_lines: Number(f.addressMinLines),
        max_lines: Number(f.addressMaxLines),
        max_line_length: Number(f.addressLineLength),
      },
      name: { rule_id: `${f.code}-NAME-${f.version}`, max_length: Number(f.nameMaxLength) },
      label_sets: f.labelSets,
    },
    currencies: list(f.currencies),
    device_envelope_ref: f.deviceEnvelope.trim() || null,
    evidence_refs: Object.fromEntries(
      CLAIMS.filter((c) => f.evidence[c]?.trim()).map((c) => [c, list(f.evidence[c])]),
    ),
  };
}
