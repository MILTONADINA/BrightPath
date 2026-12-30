export const ADMISSIONS_PATHS = {
  queue: '/admissions/applications',
  leads: '/admissions/leads',
  review: (id: string) => `/admissions/applications/${encodeURIComponent(id)}/review`,
  offers: (id: string) => `/admissions/applications/${encodeURIComponent(id)}/offers`,
  changes: (id: string) => `/admissions/applications/${encodeURIComponent(id)}/changes`,
};
