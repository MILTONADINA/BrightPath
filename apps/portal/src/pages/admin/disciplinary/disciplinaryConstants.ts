export const INCIDENT_CATEGORIES = [
  'Bullying',
  'Fighting',
  'Vandalism',
  'Theft',
  'Cheating',
  'Truancy',
  'Insubordination',
  'Dress Code Violation',
  'Drug/Alcohol',
  'Other',
];

export const SEVERITY_LEVELS = [
  { value: 'minor', label: 'Minor', color: 'bg-yellow-500' },
  { value: 'moderate', label: 'Moderate', color: 'bg-orange-500' },
  { value: 'major', label: 'Major', color: 'bg-red-500' },
  { value: 'severe', label: 'Severe', color: 'bg-red-700' },
];

export const INCIDENT_STATUSES = [
  { value: 'reported', label: 'Reported' },
  { value: 'investigating', label: 'Under Investigation' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export interface IncidentFormData {
  student_id: string;
  incident_date: string;
  category: string;
  severity: string;
  description: string;
  location: string;
  witnesses: string;
}

export interface Incident {
  id: string;
  student_id: string;
  incident_date: string;
  category: string;
  severity: string;
  description: string;
  location?: string;
  witnesses?: string;
  status: string;
  students?: { first_name?: string; last_name?: string };
}

export function getDefaultFormData(): IncidentFormData {
  return {
    student_id: '',
    incident_date: new Date().toISOString().split('T')[0],
    category: '',
    severity: 'minor',
    description: '',
    location: '',
    witnesses: '',
  };
}
