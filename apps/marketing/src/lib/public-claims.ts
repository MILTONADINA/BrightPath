/**
 * Public-claim vocabulary for INV-TRUTH-028.
 *
 * The draft release profile
 * (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md) enables no payment
 * or communication provider, no public price, plan, free tier or trial, no
 * named country, curriculum or examination body, no response-time or uptime
 * promise and no dated launch. Until an approved profile enables one of them,
 * a match below on a public marketing page is an unsupported claim.
 *
 * The vocabulary is closed. It detects the names and shapes listed here and
 * nothing else: an unlisted provider or examination body, a capability or
 * institution type presented as available, or text inside an image is not
 * detected, and is reviewed against BP-TRUTH-AC-001 instead.
 */

import { CAPABILITY_RULES } from './public-claims-capabilities';
import { withoutEvidencedClaims } from './profile-claims-artifact';

export type ClaimClass =
  | 'provider'
  | 'price'
  | 'free-or-trial'
  | 'country'
  | 'curriculum-or-exam-body'
  | 'time-promise'
  | 'dated-availability'
  | 'coverage-count'
  | 'certification-or-compliance'
  | 'ai'
  | 'outcome'
  | 'offline'
  | 'adoption'
  | 'unsupported-transport';

export interface ClaimMatch {
  claimClass: ClaimClass;
  match: string;
}

/**
 * Mirrors every `name` in apps/portal/src/lib/constants/countries-first-half.ts
 * and countries-second-half.ts: the 54 African states plus Western Sahara.
 * public-claims.test.ts fails when the two lists drift apart.
 */
export const AFRICAN_COUNTRY_NAMES: readonly string[] = [
  'Algeria',
  'Egypt',
  'Libya',
  'Morocco',
  'Sudan',
  'Tunisia',
  'Western Sahara',
  'Benin',
  'Burkina Faso',
  'Cape Verde',
  "Côte d'Ivoire",
  'Gambia',
  'Ghana',
  'Guinea',
  'Guinea-Bissau',
  'Liberia',
  'Mali',
  'Mauritania',
  'Niger',
  'Nigeria',
  'Senegal',
  'Sierra Leone',
  'Togo',
  'Angola',
  'Cameroon',
  'Central African Republic',
  'Chad',
  'Congo',
  'Democratic Republic of the Congo',
  'Equatorial Guinea',
  'Gabon',
  'São Tomé and Príncipe',
  'Burundi',
  'Comoros',
  'Djibouti',
  'Eritrea',
  'Ethiopia',
  'Kenya',
  'Madagascar',
  'Malawi',
  'Mauritius',
  'Mozambique',
  'Rwanda',
  'Seychelles',
  'Somalia',
  'South Sudan',
  'Tanzania',
  'Uganda',
  'Zambia',
  'Zimbabwe',
  'Botswana',
  'Lesotho',
  'Namibia',
  'South Africa',
  'Eswatini',
];

const COUNTRY_ALIASES = [
  'Ivory Coast',
  'Cabo Verde',
  'Swaziland',
  'DRC',
  'DR Congo',
  'Congo-Brazzaville',
  'Congo-Kinshasa',
  'Republic of the Congo',
  'Zanzibar',
  'Somaliland',
  'Sahrawi',
];

/** Demonyms and adjectives; "Central African" is omitted as a region word. */
const COUNTRY_DEMONYMS = [
  'Algerian',
  'Egyptian',
  'Libyan',
  'Moroccan',
  'Sudanese',
  'Tunisian',
  'Beninese',
  'Burkinabè',
  'Burkinabe',
  'Cape Verdean',
  'Cabo Verdean',
  'Ivorian',
  'Gambian',
  'Ghanaian',
  'Guinean',
  'Bissau-Guinean',
  'Liberian',
  'Malian',
  'Mauritanian',
  'Nigerien',
  'Nigerian',
  'Senegalese',
  'Sierra Leonean',
  'Togolese',
  'Angolan',
  'Cameroonian',
  'Chadian',
  'Congolese',
  'Equatoguinean',
  'Gabonese',
  'Santomean',
  'Burundian',
  'Comorian',
  'Djiboutian',
  'Eritrean',
  'Ethiopian',
  'Kenyan',
  'Malagasy',
  'Malawian',
  'Mauritian',
  'Mozambican',
  'Rwandan',
  'Seychellois',
  'Somali',
  'Somalian',
  'South Sudanese',
  'Tanzanian',
  'Ugandan',
  'Zambian',
  'Zimbabwean',
  'Motswana',
  'Batswana',
  'Botswanan',
  'Basotho',
  'Mosotho',
  'Namibian',
  'South African',
  'Swazi',
  'Emaswati',
  'Liswati',
];

/** ISO 4217 codes of the mirrored countries, plus common foreign codes. */
const CURRENCY_CODES = [
  'AOA',
  'BIF',
  'BWP',
  'CDF',
  'CFA',
  'CVE',
  'DJF',
  'DZD',
  'EGP',
  'ERN',
  'ETB',
  'EUR',
  'FCFA',
  'GBP',
  'GHS',
  'GMD',
  'GNF',
  'KES',
  'KMF',
  'LRD',
  'LSL',
  'LYD',
  'MAD',
  'MGA',
  'MRU',
  'MUR',
  'MWK',
  'MZN',
  'NAD',
  'NGN',
  'RWF',
  'SCR',
  'SDG',
  'SLE',
  'SLL',
  'SOS',
  'SSP',
  'STN',
  'SZL',
  'TND',
  'TZS',
  'UGX',
  'USD',
  'XAF',
  'XOF',
  'ZAR',
  'ZMW',
  'ZWG',
  'ZWL',
];

/** Local abbreviations written before an amount ("KSh 500", "R 99"). */
const CURRENCY_PREFIXES = [
  'KShs',
  'KSh',
  'Kshs',
  'Ksh',
  'TShs',
  'TSh',
  'UShs',
  'USh',
  'Shs',
  'Sh',
  'FRw',
  'RF',
  'FBu',
  'FG',
  'Le',
  'Kz',
  'Br',
  'ZK',
  'MK',
  'DA',
  'Dhs',
  'DH',
  'LE',
  'MT',
  'R',
];

const CURRENCY_WORDS = [
  'shillings?',
  'bob',
  'naira',
  'kobo',
  'cedis?',
  'pesewas?',
  'rand',
  'cents?',
  'dollars?',
  'euros?',
  'pounds?',
  'francs?',
  'birr',
  'kwacha',
  'dirhams?',
  'dinars?',
  'pula',
  'leones?',
  'dalasis?',
  'nakfa',
  'ariary',
  'meticais',
  'meticals?',
  'kwanzas?',
  'emalangeni',
  'lilangeni',
  'maloti',
  'loti',
  'ouguiyas?',
  'dobras?',
  'escudos?',
  'rupees?',
];

const PROVIDERS = [
  'M-?Pesa',
  'MTN(?:\\s+MoMo)?',
  'MoMo',
  'Airtel(?:\\s+Money)?',
  'Orange\\s+Money',
  'Vodafone\\s+Cash',
  'Vodacom',
  'Tigo\\s*Pesa',
  'EcoCash',
  'Moov\\s+Money',
  'Wave\\s+(?:Mobile\\s+)?Money',
  'Flutterwave',
  'Paystack',
  'Stripe',
  'PayPal',
  'Pesapal',
  'DPO\\s*(?:Pay|Group)',
  'Cellulant',
  'Interswitch',
  'Remita',
  'Chipper(?:\\s*Cash)?',
  'Paga',
  'OPay',
  'PalmPay',
  'Hubtel',
  'Yoco',
  'PayFast',
  'Ozow',
  'PayU',
  'Visa',
  'Mastercard',
  'Apple\\s+Pay',
  'Google\\s+Pay',
  "Africa['’]s\\s+Talking",
  'Twilio',
  'Infobip',
  'Termii',
  'Vonage',
  'Nexmo',
  'WhatsApp',
  'Telegram',
  'Viber',
];

const EXAM_ABBREVIATIONS = [
  'KCSE',
  'KCPE',
  'KPSEA',
  'KJSEA',
  'KNEC',
  'CBC',
  'CBE',
  'BECE',
  'WASSCE',
  'WAEC',
  'NECO',
  'NABTEB',
  'JAMB',
  'UTME',
  'NECTA',
  'CSEE',
  'ACSEE',
  'PSLE',
  'UNEB',
  'UCE',
  'UACE',
  'PLE',
  'ZIMSEC',
  'ECZ',
  'MANEB',
  'MSCE',
  'JCE',
  'NSC',
  'IEB',
  'BGCSE',
  'IGCSE',
  'GCSE',
  'GCE',
  'BEPC',
  'CEPE',
  'CBSE',
  'ICSE',
  'Edexcel',
];

const MONTHS =
  'January|February|March|April|May|June|July|August|September|October|November|December';
const NUMBER_WORD =
  '\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty[\\s-]four|forty[\\s-]eight|seventy[\\s-]two';
const TIME_UNIT = '(?:minutes?|mins?|hours?|hrs?|days?|weeks?)';
/** Same-line whitespace, including no-break spaces, but never a line break. */
const SP = '[^\\S\\r\\n]*';
const AMOUNT = '\\d[\\d,.]*';
const NOT_LETTER_AFTER = '(?![\\p{L}\\p{N}])';
const NOT_LETTER_BEFORE = '(?<![\\p{L}\\p{N}])';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Accept straight or curly apostrophes, unaccented letters and spacing. */
function flexibleName(name: string): string {
  return escapeRegExp(name)
    .replace(/'/g, "['’]")
    .replace(/ô/g, '[oô]')
    .replace(/ã/g, '[aã]')
    .replace(/é/g, '[eé]')
    .replace(/í/g, '[ií]')
    .replace(/è/g, '[eè]')
    .replace(/-/g, '[-\\s]')
    .replace(/ /g, '\\s+');
}

function byLengthDescending(values: readonly string[]): string[] {
  return [...values].sort((a, b) => b.length - a.length);
}

const countryAlternatives = [
  ...byLengthDescending([...AFRICAN_COUNTRY_NAMES, ...COUNTRY_ALIASES]).map(flexibleName),
  ...byLengthDescending(COUNTRY_DEMONYMS).map((name) => `${flexibleName(name)}s?`),
];

const OUTCOME_RULES: ReadonlyArray<{ claimClass: ClaimClass; pattern: RegExp }> = [
  // FR-011 / O-97-1: an outcome need not contain a percentage to be a claim.
  {
    claimClass: 'outcome',
    pattern:
      /\b(?:schools?|teachers?|educators?|institutions?)\s+(?:(?:have|has|are|is)\s+)?report(?:s|ed|ing)?\s+positive\s+(?:results?|outcomes?)\b/giu,
  },
  {
    claimClass: 'outcome',
    pattern:
      /\b(?:improv(?:e[sd]?|ing)|boost(?:s|ed|ing)?|increas(?:e[sd]?|ing)|rais(?:e[sd]?|ing)|lift(?:s|ed|ing)?)\s+(?:(?:your|our|learner|student|school|academic)\s+){0,3}(?:outcomes?|results?|grades?|performance|learning|attendance(?:\s+rates?)?|attainment|achievement)\b|\b(?:sav(?:e[sd]?|ing)|reduc(?:e[sd]?|ing)|cut(?:s|ting)?|eliminat(?:e[sd]?|ing))\s+(?:(?:you|us|your|our|staff|teachers|schools|up\s+to|at\s+least|over|more\s+than|countless|several|many|a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+(?:\.\d+)?)\s+){0,5}(?:hours?|minutes?|time(?!\s+zone\b)|(?:administrative\s+)?(?:workload|burden|costs?|effort))\b|\btime[\s-]+saving\b|\befficacy\b|\b(?:best|better)\s+investment\b|\b(?:delivers?|provides?)\s+(?:measurable|proven|real)\s+value\b/giu,
  },
  {
    claimClass: 'outcome',
    pattern:
      /\b(?:better|improved|higher|stronger)\s+(?:results|outcomes|grades|performance|learning)\b|\d+(?:\.\d+)?\s*%\s*(?:more|less|fewer|faster|higher|lower|better|increase|improvement|reduction|growth)\b|\b(?:improves?|boosts?|increases?|reduces?|cuts?|raises?)\b[^.\n]{0,40}?\d+(?:\.\d+)?\s*%|(?<!not\s)\bproven\b|\bguarantee[sd]?\s+(?:results?|outcomes?|improvements?|time[\s-]+savings?)\b/giu,
  },
  {
    claimClass: 'adoption',
    pattern:
      /\b(?:schools?|teachers?|educators?|institutions?)\s+(?:trust|choose|love|rely\s+on|use)\s+BrightPath\b|\bjoin\s+(?:\d[\d,]*\+?|hundreds|thousands|millions)(?:\s+of)?\s+(?:schools?|teachers?|educators?|institutions?|users?)\b|\b(?:trusted|loved|chosen|adopted|relied\s+on)\s+by\b|\bused\s+by\s+(?:\d[\d,]*\+?|hundreds|thousands|millions|schools?|teachers?|educators?|institutions?)\b|\b(?:testimonials?|case\s+stud(?:y|ies))\b|\bleading\s+(?:provider|platform|solution)\b|^\s*\d[\d,]*\+?\s+(?:schools?|teachers?|learners?|students?|users?)\s*[.!]?\s*$/giu,
  },
];

const RULES: ReadonlyArray<{ claimClass: ClaimClass; pattern: RegExp }> = [
  ...CAPABILITY_RULES,
  ...OUTCOME_RULES,
  {
    claimClass: 'provider',
    pattern: new RegExp(`\\b(?:${PROVIDERS.join('|')})\\b`, 'giu'),
  },
  {
    claimClass: 'price',
    pattern: new RegExp(`(?:US\\$|\\$|€|£|₦|GH₵|GH¢|₵|E£)${SP}${AMOUNT}`, 'gu'),
  },
  {
    claimClass: 'price',
    pattern: new RegExp(
      `\\b(?:${[...CURRENCY_CODES, ...CURRENCY_PREFIXES].join('|')})\\.?${SP}${AMOUNT}`,
      'gu'
    ),
  },
  {
    claimClass: 'price',
    pattern: new RegExp(
      `${AMOUNT}${SP}(?:${CURRENCY_CODES.join('|')}|F${SP}CFA|€|£|₦|₵)${NOT_LETTER_AFTER}`,
      'gu'
    ),
  },
  {
    claimClass: 'price',
    pattern: new RegExp(
      `${AMOUNT}${SP}(?:k|m|bn|thousand|million|billion)?${SP}(?:${CURRENCY_WORDS.join('|')})${NOT_LETTER_AFTER}`,
      'giu'
    ),
  },
  {
    claimClass: 'price',
    pattern: new RegExp(
      `${AMOUNT}${SP}(?:\\/|per|an?|each)${SP}(?:learner|student|pupil|child|user|seat|teacher|account|month|mo|year|yr|term|annum|semester|week)s?${NOT_LETTER_AFTER}`,
      'giu'
    ),
  },
  {
    claimClass: 'price',
    pattern: new RegExp(
      `\\bper${SP}(?:learner|student|pupil|child|user|seat|teacher)${SP}(?:per|an?|each|\\/)${SP}(?:year|term|month|annum|semester)\\b`,
      'giu'
    ),
  },
  {
    claimClass: 'price',
    pattern: new RegExp(
      `\\b(?:plans?|pricing|prices?|subscriptions?)${SP}(?:start|starts|starting|begin|begins|from)\\b|\\bstarting${SP}(?:at|from)\\b|\\bas${SP}low${SP}as\\b|\\bfrom${SP}(?:just|only)\\b`,
      'giu'
    ),
  },
  {
    claimClass: 'price',
    pattern: new RegExp(
      `\\b(?:starter|basic|standard|pro|professional|premium|enterprise|growth|business|plus|unlimited|lite)${SP}(?:plans?|tiers?|packages?|editions?|bundles?)\\b`,
      'giu'
    ),
  },
  {
    claimClass: 'free-or-trial',
    pattern: new RegExp(
      `\\btrials?\\b|(?<!\\bfeel${SP})(?<![\\p{L}\\p{N}-])free${NOT_LETTER_AFTER}|\\bfreemium\\b|\\bno[\\s-]+cost\\b|\\bat${SP}no${SP}(?:cost|charge)\\b|\\bno${SP}credit${SP}card\\b|\\bzero[\\s-]+cost\\b|\\bmoney[\\s-]+back\\b`,
      'giu'
    ),
  },
  {
    claimClass: 'country',
    pattern: new RegExp(
      `${NOT_LETTER_BEFORE}(?:${countryAlternatives.join('|')})${NOT_LETTER_AFTER}`,
      'giu'
    ),
  },
  {
    claimClass: 'curriculum-or-exam-body',
    pattern: new RegExp(
      `${NOT_LETTER_BEFORE}(?:${EXAM_ABBREVIATIONS.join('|')})${NOT_LETTER_AFTER}|(?<![\\d-])8-4-4(?![\\d-])|\\b(?:A|AS|O)(?:-[Ll]evels?|\\s+Levels?)\\b`,
      'gu'
    ),
  },
  {
    claimClass: 'curriculum-or-exam-body',
    pattern: new RegExp(
      `\\bmatric(?:ulation)?\\b|\\bcambridge\\b|\\binternational${SP}baccalaureate\\b|\\bIB${SP}(?:diploma|curriculum|programme|program|PYP|MYP|DP)\\b|\\bbaccalaur[ée]at\\b|\\b(?:american|british|french|national|competency[\\s-]based)${SP}curricul(?:um|a)\\b`,
      'giu'
    ),
  },
  {
    claimClass: 'time-promise',
    pattern: new RegExp(
      `\\b(?:within|in${SP}under|in${SP}less${SP}than|under)${SP}(?:${NUMBER_WORD})${SP}(?:business${SP}|working${SP})?${TIME_UNIT}\\b|\\b(?:reply|replies|respond|responds|response|answers?|turnaround)${SP}(?:in|time${SP}of)${SP}(?:${NUMBER_WORD})${SP}${TIME_UNIT}\\b|\\b24${SP}\\/${SP}7\\b|\\b24x7\\b|\\b(?:a)?round[\\s-]+the[\\s-]+clock\\b|\\bsame[\\s-]+day\\b|\\bnext[\\s-]+(?:business|working)[\\s-]+day\\b|\\b\\d{2,3}(?:\\.\\d+)?${SP}%${SP}(?:uptime|availability)\\b|\\buptime${SP}guarantee\\b|\\bguaranteed${SP}(?:response|reply|uptime|availability)\\b`,
      'giu'
    ),
  },
  {
    claimClass: 'time-promise',
    pattern: /\bSLA\b/gu,
  },
  {
    claimClass: 'dated-availability',
    pattern: new RegExp(
      `\\bcoming${SP}soon\\b|\\blaunch(?:es|ing)?${SP}(?:soon|this|next)\\b|\\b(?:launch(?:es|ing)?|available)${SP}(?:soon|(?:in|on|by|from)${SP}(?:Q[1-4]|20\\d\\d|${MONTHS}))\\b|\\b(?:Q[1-4]|H[12])[\\s-]*20\\d\\d\\b|\\b(?:early|mid|late|end${SP}of)[\\s-]+20\\d\\d\\b`,
      'giu'
    ),
  },
];

/**
 * Fold look-alike characters so a claim cannot hide behind them: compatibility
 * forms (full-width letters, ligatures), every Unicode hyphen or minus (U+2011
 * in "M\u2011Pesa") and invisible characters (soft hyphen, zero-width).
 */
export function normalizeForClaims(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-');
}

/**
 * Every unsupported public claim in `text`, once per class and matched text.
 * An empty result means only that nothing in the closed vocabulary matched.
 */
export function findUnsupportedClaims(rawText: string): ClaimMatch[] {
  const text = normalizeForClaims(rawText);
  const seen = new Set<string>();
  const found: ClaimMatch[] = [];
  for (const { claimClass, pattern } of RULES) {
    for (const hit of text.matchAll(pattern)) {
      const match = hit[0].trim();
      const key = `${claimClass}\u0000${match}`;
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ claimClass, match });
    }
  }
  // US-08.1: only a reviewed artifact's EVIDENCED cell supports a claim.
  return withoutEvidencedClaims(found);
}

/**
 * FR-011 benefit/adoption vocabulary, also included in marketing's stricter
 * RULES. Operational capacity counts, record-saving actions, price discounts
 * and explicit "not proven" status are not efficacy/adoption assertions. This
 * does not relax marketing's existing price, assurance or count enforcement.
 */
export function findUnsupportedOutcomeClaims(rawText: string): ClaimMatch[] {
  const text = normalizeForClaims(rawText).replace(/\s+/g, ' ');
  return OUTCOME_RULES.flatMap(({ claimClass, pattern }) =>
    [...text.matchAll(pattern)].map((hit) => ({ claimClass, match: hit[0].trim() }))
  );
}
