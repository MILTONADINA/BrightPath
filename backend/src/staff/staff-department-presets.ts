/**
 * Static department presets keyed by institution level. There is no backing
 * table for these in the database — they are sensible per-level defaults the
 * portal offers when bootstrapping a school's departments. Returning `[]` for
 * an unknown level keeps the contract well-formed.
 */
export interface DepartmentPreset {
  id: string;
  name: string;
  code: string;
  category: string;
  description?: string;
}

const ACADEMIC = 'academic';
const ADMIN = 'administration';
const SUPPORT = 'support';

const SECONDARY: DepartmentPreset[] = [
  { id: 'sciences', name: 'Sciences', code: 'SCI', category: ACADEMIC },
  { id: 'mathematics', name: 'Mathematics', code: 'MAT', category: ACADEMIC },
  { id: 'languages', name: 'Languages', code: 'LAN', category: ACADEMIC },
  { id: 'humanities', name: 'Humanities', code: 'HUM', category: ACADEMIC },
  { id: 'technicals', name: 'Technicals', code: 'TEC', category: ACADEMIC },
  {
    id: 'administration',
    name: 'Administration',
    code: 'ADM',
    category: ADMIN,
  },
];

const PRIMARY: DepartmentPreset[] = [
  {
    id: 'lower-primary',
    name: 'Lower Primary',
    code: 'LP',
    category: ACADEMIC,
  },
  {
    id: 'upper-primary',
    name: 'Upper Primary',
    code: 'UP',
    category: ACADEMIC,
  },
  {
    id: 'administration',
    name: 'Administration',
    code: 'ADM',
    category: ADMIN,
  },
];

const PRE_PRIMARY: DepartmentPreset[] = [
  { id: 'early-years', name: 'Early Years', code: 'EY', category: ACADEMIC },
  { id: 'care', name: 'Care & Welfare', code: 'CAR', category: SUPPORT },
];

const TERTIARY: DepartmentPreset[] = [
  {
    id: 'faculty-science',
    name: 'Faculty of Science',
    code: 'FOS',
    category: ACADEMIC,
  },
  {
    id: 'faculty-arts',
    name: 'Faculty of Arts',
    code: 'FOA',
    category: ACADEMIC,
  },
  {
    id: 'faculty-business',
    name: 'Faculty of Business',
    code: 'FOB',
    category: ACADEMIC,
  },
  {
    id: 'faculty-engineering',
    name: 'Faculty of Engineering',
    code: 'FOE',
    category: ACADEMIC,
  },
  { id: 'registry', name: 'Registry', code: 'REG', category: ADMIN },
];

const TVET: DepartmentPreset[] = [
  { id: 'engineering', name: 'Engineering', code: 'ENG', category: ACADEMIC },
  { id: 'ict', name: 'ICT', code: 'ICT', category: ACADEMIC },
  { id: 'business', name: 'Business Studies', code: 'BUS', category: ACADEMIC },
  { id: 'hospitality', name: 'Hospitality', code: 'HOS', category: ACADEMIC },
  {
    id: 'administration',
    name: 'Administration',
    code: 'ADM',
    category: ADMIN,
  },
];

const PRESETS_BY_LEVEL: Record<string, DepartmentPreset[]> = {
  'pre-primary': PRE_PRIMARY,
  primary: PRIMARY,
  'junior-secondary': SECONDARY,
  secondary: SECONDARY,
  tvet: TVET,
  tertiary: TERTIARY,
  university: TERTIARY,
  postgraduate: TERTIARY,
};

/** Returns presets for a level, or `[]` for an unknown/absent level. */
export function getDepartmentPresets(
  level?: string | null,
): DepartmentPreset[] {
  if (!level) return [];
  return PRESETS_BY_LEVEL[level] ?? [];
}
