/**
 * Locale and provider vocabulary for the in-product claims check (feature 08
 * FR-007, INV-TRUTH-028, INV-TRUTH-042).
 *
 * The vocabulary is closed: it detects the names listed here (plus any extra
 * locale/provider label a reviewed artifact names) and nothing else. Provider
 * names are copied from PROVIDERS in apps/marketing/src/lib/public-claims.ts;
 * locale cells use the backend's 'locale' dimension with ISO 639-1 subjects
 * (backend/src/cohort-profiles/US-08.1.reach-claims.spec.ts). Naming a locale
 * or provider here is NOT an availability claim.
 */
import { COUNTRY_VOCABULARY, type ClaimVocabularyEntry } from './claim-countries';

export type { ClaimVocabularyEntry } from './claim-countries';

const l = (subject: string, ...names: string[]): ClaimVocabularyEntry => ({
  dimension: 'locale',
  subject,
  names,
});

const p = (subject: string, ...names: string[]): ClaimVocabularyEntry => ({
  dimension: 'provider',
  subject,
  names,
});

/** The seven portal catalogue languages first, then other candidate locales. */
export const LOCALE_VOCABULARY: readonly ClaimVocabularyEntry[] = Object.freeze([
  l('en', 'English'),
  l('fr', 'French', 'Français', 'Francais'),
  l('sw', 'Swahili', 'Kiswahili'),
  l('ar', 'Arabic', 'العربية'),
  l('ha', 'Hausa'),
  l('yo', 'Yoruba', 'Yorùbá'),
  l('am', 'Amharic', 'አማርኛ'),
  l('pt', 'Portuguese', 'Português', 'Portugues'),
  l('ig', 'Igbo'),
  l('zu', 'Zulu', 'isiZulu'),
  l('xh', 'Xhosa', 'isiXhosa'),
  l('af', 'Afrikaans'),
  l('so', 'Somali', 'Soomaali'),
  l('rw', 'Kinyarwanda'),
  l('lg', 'Luganda'),
  l('sn', 'Shona', 'chiShona'),
  l('om', 'Oromo', 'Afaan Oromoo'),
  l('ti', 'Tigrinya'),
  l('wo', 'Wolof'),
  l('ln', 'Lingala'),
  l('ak', 'Akan', 'Twi'),
  l('mg', 'Malagasy'),
  l('st', 'Sesotho', 'Sotho'),
  l('tn', 'Setswana', 'Tswana'),
  l('ny', 'Chichewa', 'Nyanja'),
  l('ff', 'Fula', 'Fulfulde', 'Pulaar'),
  l('ee', 'Ewe'),
  l('tzm', 'Tamazight', 'Berber'),
]);

export const PROVIDER_VOCABULARY: readonly ClaimVocabularyEntry[] = Object.freeze([
  p('mpesa', 'M-Pesa', 'MPesa'),
  p('mtn-momo', 'MTN MoMo', 'MTN Mobile Money', 'MoMo', 'MTN'),
  p('airtel-money', 'Airtel Money', 'Airtel'),
  p('orange-money', 'Orange Money'),
  p('vodafone-cash', 'Vodafone Cash'),
  p('vodacom', 'Vodacom'),
  p('tigo-pesa', 'Tigo Pesa', 'TigoPesa'),
  p('ecocash', 'EcoCash'),
  p('moov-money', 'Moov Money'),
  p('wave', 'Wave Mobile Money', 'Wave Money'),
  p('flutterwave', 'Flutterwave'),
  p('paystack', 'Paystack'),
  p('stripe', 'Stripe'),
  p('paypal', 'PayPal'),
  p('pesapal', 'Pesapal'),
  p('dpo', 'DPO Pay', 'DPO Group'),
  p('cellulant', 'Cellulant'),
  p('interswitch', 'Interswitch'),
  p('remita', 'Remita'),
  p('chipper-cash', 'Chipper Cash', 'Chipper'),
  p('paga', 'Paga'),
  p('opay', 'OPay'),
  p('palmpay', 'PalmPay'),
  p('hubtel', 'Hubtel'),
  p('yoco', 'Yoco'),
  p('payfast', 'PayFast'),
  p('ozow', 'Ozow'),
  p('payu', 'PayU'),
  p('visa', 'Visa'),
  p('mastercard', 'Mastercard'),
  p('apple-pay', 'Apple Pay'),
  p('google-pay', 'Google Pay'),
  p('africas-talking', "Africa's Talking"),
  p('twilio', 'Twilio'),
  p('infobip', 'Infobip'),
  p('termii', 'Termii'),
  p('vonage', 'Vonage', 'Nexmo'),
  p('whatsapp', 'WhatsApp'),
  p('telegram', 'Telegram'),
  p('viber', 'Viber'),
]);

/** Every built-in vocabulary entry, countries first. */
export const CLAIM_VOCABULARY: readonly ClaimVocabularyEntry[] = Object.freeze([
  ...COUNTRY_VOCABULARY,
  ...LOCALE_VOCABULARY,
  ...PROVIDER_VOCABULARY,
]);

/** Dimensions this check can evidence; every other dimension is ignored. */
export const CLAIM_DIMENSIONS: readonly string[] = ['country', 'locale', 'provider'];
