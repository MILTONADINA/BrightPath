/**
 * Plain-language copy for the country profile and locale screens
 * (feature-11 "UX Content, Design System & Accessibility").
 *
 * Keys are stable so the strings can move into translation catalogues once a
 * second UI language is enabled with human review; English is the only
 * enabled UI language in the first profile (OWNER-UX-001).
 *
 * No national phone format is hard-coded here (FR-004): the example always
 * comes from the selected profile's phone rule set.
 */

export const COPY = {
  profileTitle: 'Country profile',
  profileEmpty: 'No country profile selected',
  profileEmptyHelp: 'Choose the exact country profile your school uses. Choosing a country does not switch on any feature, provider or language.',
  profileStatusEvidenced: 'Country profile: evidenced for testing. This does not mean other features are switched on.',
  profileStatusProposal: 'This country profile is a design proposal. It is not available for use.',
  profileStatusRetired: 'This country profile has been retired. Choose a current version.',
  profileStatusUnknown: 'This country profile has a status we do not recognise. It is not available for use.',
  loadFailed: 'We could not load your country profile. Nothing was changed.',
  retry: 'Try again',
  denied: 'You do not have permission to view or change the country profile. Ask your school administrator.',
  offline: 'You are offline. Nothing was saved.',
  onlineRequired: 'Online required',
  paused: 'This service is paused for your school. Your records are safe. Please try again later or contact support.',
  conflict: 'Someone changed this; review.',
  rateLimited: 'Too many attempts. Wait a minute, then try again. Nothing was changed.',
  stepUp: 'Your second factor was not confirmed. Nothing was changed.',
  genericFailure: 'Something went wrong. Nothing was changed. Try again.',
  saved: 'Saved.',
  selectProfile: 'Profile version',
  saveProfile: 'Use this profile',
  noEvidencedProfiles: 'No evidenced country profile is available yet.',
  nameLabel: 'Full name',
  nameHelp: 'Enter the full name as it is written. If there is only one name, that is fine.',
  preferredNameLabel: 'How should we call you? (optional)',
  nameRejected: 'We could not accept this name. Check it is written as it should be, then try again. Nothing was changed.',
  nameEmpty: 'Enter the full name. One name is fine.',
  phoneLabel: 'Phone number',
  phoneHintWithExample: (example: string) =>
    `Enter it with its country code (for example ${example}) or as a local number.`,
  phoneHintNoExample: 'Enter it with its country code or as a local number.',
  phoneRejectedWithExample: (example: string) =>
    `We could not read this phone number. Enter it with its country code (for example ${example}) or as a local number. Nothing was changed.`,
  phoneRejectedNoExample:
    'We could not read this phone number. Enter it with its country code or as a local number. Nothing was changed.',
  phoneStoredAs: (canonical: string) => `It will be stored as ${canonical}.`,
  phoneServerDecides: 'The school system checks the number when you leave this field.',
  addressLabel: 'Address',
  addressLine: (n: number) => `Address line ${n}`,
  addressHelp: 'Write the address the way it is used locally. Lines can be in any order and any script.',
  addressAddLine: 'Add another line',
  addressRejected: 'We could not accept this address. Check the lines and try again. Nothing was changed.',
  optionalPart: (label: string) => `${label} (optional)`,
  checking: 'Checking…',
  looksValid: 'This looks right for the selected country profile.',
  localeTitle: 'Locale',
  timezoneLabel: 'School time zone',
  currencyLabel: 'School currency',
  currencyConfirmTitle: 'Change the school currency?',
  currencyConfirmBody: (from: string, to: string) =>
    `New amounts will default to ${to}. Existing amounts stay in ${from || 'their recorded currency'}; they are not converted or reinterpreted.`,
  currencyConfirm: 'Change currency',
  cancel: 'Cancel',
  calendarPolicyLabel: 'Calendar policy',
  calendarPolicyNone: 'The selected profile does not state a calendar policy.',
  saveLocale: 'Save time zone',
  tryOutTitle: 'Check a name or contact',
  tryOutHelp: 'Try a value against the selected country profile. Nothing is saved here.',
  labelsTitle: 'Labels',
  labelsHelp: 'Labels such as family, religion, gender or disability are optional and need a purpose.',
  labelSetLabel: 'Label set',
  labelValuesLabel: 'Allowed values (one per line)',
  notRecorded: 'Not recorded',
  notRecordedHelp: '"Not recorded" is always available.',
  purposeLabel: 'Purpose',
  purposeRequired: 'Say why this information is needed. If there is no reason, leave it out.',
  saveLabels: 'Save labels',
  rulesTitle: 'Country profile rules',
  rulesHelp: 'These rules come from the selected country profile. They cannot be edited here.',
  phoneRulesHeading: 'Phone numbers',
  addressRulesHeading: 'Addresses',
  nameRulesHeading: 'Names',
  rulesNotStated: 'The profile does not describe this rule.',
} as const;
