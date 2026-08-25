/**
 * SchoolSettings I/O helpers — extracted to keep SchoolSettings.tsx under the
 * 300-line portal cap. Maps the org profile (GET /organization/schools/:id/basic)
 * onto the editable form state and back into the PATCH body so every control —
 * School Information, Academic, System, and Communication — actually round-trips
 * instead of being silently dropped on Save.
 */
import type { SchoolProfileData } from '@/lib/api/admin';

export interface SchoolSettingsState {
  // School Information — hydrated from the real organization (never seeded with
  // placeholder values that would overwrite the tenant's profile on Save).
  schoolName: string;
  schoolType: string;
  address: string;
  phone: string;
  email: string;
  website: string;

  // Academic Settings
  academicYear: string;
  termsPerYear: number;
  schoolDays: string[];

  // System Settings
  allowOnlinePayments: boolean;
  allowParentPortal: boolean;
  allowStudentSelfRegistration: boolean;
  requireEmailVerification: boolean;

  // Communication Settings
  enableSMS: boolean;
  enableEmail: boolean;
  enableWhatsApp: boolean;
  defaultLanguage: string;
}

export const INITIAL_SCHOOL_SETTINGS: SchoolSettingsState = {
  schoolName: '',
  schoolType: '',
  address: '',
  phone: '',
  email: '',
  website: '',
  academicYear: '',
  termsPerYear: 0,
  schoolDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  allowOnlinePayments: true,
  allowParentPortal: true,
  allowStudentSelfRegistration: false,
  requireEmailVerification: true,
  enableSMS: true,
  enableEmail: true,
  enableWhatsApp: false,
  defaultLanguage: 'English',
};

/**
 * Merge the persisted org profile onto the current form state so the controls
 * reflect what is actually stored. Missing preference keys fall back to the
 * previous value so a first-ever save (empty `preferences`) keeps the defaults.
 */
export function hydrateSchoolSettings(
  prev: SchoolSettingsState,
  profile: SchoolProfileData
): SchoolSettingsState {
  const p = profile.preferences ?? {};
  return {
    ...prev,
    schoolName: profile.name || '',
    schoolType: profile.type || '',
    address: profile.address || '',
    phone: profile.phone || '',
    email: profile.email || '',
    website: profile.website || '',
    academicYear: p.academic_year ?? prev.academicYear,
    termsPerYear: p.terms_per_year ?? prev.termsPerYear,
    allowOnlinePayments: p.allow_online_payments ?? prev.allowOnlinePayments,
    allowParentPortal: p.allow_parent_portal ?? prev.allowParentPortal,
    allowStudentSelfRegistration:
      p.allow_student_self_registration ?? prev.allowStudentSelfRegistration,
    requireEmailVerification: p.require_email_verification ?? prev.requireEmailVerification,
    enableSMS: p.enable_sms ?? prev.enableSMS,
    enableEmail: p.enable_email ?? prev.enableEmail,
    enableWhatsApp: p.enable_whatsapp ?? prev.enableWhatsApp,
    defaultLanguage: p.default_language ?? prev.defaultLanguage,
  };
}

/**
 * Build the PATCH body for updateSchool. Blank optional strings are omitted so
 * the backend's @IsEmail()/@IsString() validators never see "". Academic /
 * System / Communication controls are nested under `preferences`, which the org
 * service persists into the settings JSON alongside logo_url/motto.
 */
export function buildSchoolSettingsBody(settings: SchoolSettingsState): Record<string, unknown> {
  const preferences: Record<string, unknown> = {
    allow_online_payments: settings.allowOnlinePayments,
    allow_parent_portal: settings.allowParentPortal,
    allow_student_self_registration: settings.allowStudentSelfRegistration,
    require_email_verification: settings.requireEmailVerification,
    enable_sms: settings.enableSMS,
    enable_email: settings.enableEmail,
    enable_whatsapp: settings.enableWhatsApp,
    default_language: settings.defaultLanguage,
  };
  if (settings.academicYear.trim()) {
    preferences.academic_year = settings.academicYear.trim();
  }
  if (Number.isInteger(settings.termsPerYear) && settings.termsPerYear > 0) {
    preferences.terms_per_year = settings.termsPerYear;
  }
  const body: Record<string, unknown> = { preferences };
  if (settings.schoolName.trim()) body.name = settings.schoolName.trim();
  if (settings.schoolType.trim()) body.type = settings.schoolType.trim();
  if (settings.address.trim()) body.address = settings.address.trim();
  if (settings.phone.trim()) body.phone = settings.phone.trim();
  if (settings.email.trim()) body.email = settings.email.trim();
  if (settings.website.trim()) body.website = settings.website.trim();
  return body;
}
