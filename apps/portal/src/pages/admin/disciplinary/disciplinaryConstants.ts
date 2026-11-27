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
  /** behavior_incidents.severity is nullable on the wire (BehaviorIncident). */
  severity?: string;
  description: string;
  location?: string;
  witnesses?: string;
  status: string;
  students?: { first_name?: string; last_name?: string } | null;
}

export function getDefaultFormData(incidentDate = ''): IncidentFormData {
  // INV-TIME-001: behavior_incidents.incident_date is DATE. The tenant-aware
  // UI boundary must inject its calendar day; a shared module cannot infer it.
  return {
    student_id: '',
    incident_date: incidentDate,
    category: '',
    severity: 'minor',
    description: '',
    location: '',
    witnesses: '',
  };
}
