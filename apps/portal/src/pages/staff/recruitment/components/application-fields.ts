/** The application fields the backend allows (no protected or proxy field; no file). */
export const APPLICATION_FIELDS = [
  { key: 'full_name', label: 'Full name' },
  { key: 'contact_email', label: 'Contact email' },
  { key: 'contact_phone', label: 'Contact phone' },
  { key: 'employment_history', label: 'Employment history' },
  { key: 'qualifications', label: 'Qualifications' },
  { key: 'availability', label: 'Availability' },
] as const;
