import { canonicalizePhone } from '../common/phone-normalization.helper';

interface GuardianContactSource {
  smsOptIn: boolean | null;
  emailOptIn: boolean | null;
  phones: Array<string | null | undefined>;
  emails: Array<string | null | undefined>;
}

interface GuardianContactInput {
  countryCode: string;
  fallbackPhones: Array<string | null | undefined>;
  fallbackEmails: Array<string | null | undefined>;
  guardians: GuardianContactSource[];
}

const canonicalEmail = (value: string | null | undefined) =>
  value?.trim().toLowerCase() || null;

/** Reconcile legacy fallbacks with linked identity, consent, and E.164 aliases. */
export function reconcileGuardianReminderContacts({
  countryCode,
  fallbackPhones,
  fallbackEmails,
  guardians,
}: GuardianContactInput): { phones: string[]; emails: string[] } {
  const phones = new Set<string>();
  const emails = new Set<string>();
  const blockedPhones = new Set<string>();
  const blockedEmails = new Set<string>();

  for (const phone of fallbackPhones) {
    const canonical = canonicalizePhone(phone, countryCode);
    if (canonical) phones.add(canonical);
  }
  for (const email of fallbackEmails) {
    const canonical = canonicalEmail(email);
    if (canonical) emails.add(canonical);
  }
  for (const guardian of guardians) {
    for (const raw of guardian.phones) {
      const canonical = canonicalizePhone(raw, countryCode);
      if (!canonical) continue;
      if (guardian.smsOptIn === false) blockedPhones.add(canonical);
      if (guardian.smsOptIn === true) phones.add(canonical);
    }
    for (const raw of guardian.emails) {
      const canonical = canonicalEmail(raw);
      if (!canonical) continue;
      if (guardian.emailOptIn === false) blockedEmails.add(canonical);
      if (guardian.emailOptIn === true) emails.add(canonical);
    }
  }
  for (const blocked of blockedPhones) phones.delete(blocked);
  for (const blocked of blockedEmails) emails.delete(blocked);
  return { phones: [...phones], emails: [...emails] };
}
