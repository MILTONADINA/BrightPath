// Option shapes read from the list endpoints used by the Selectors components.

export interface SubjectOption {
  id: string;
  name: string;
  code?: string | null;
}

export interface ClassOption {
  id: string;
  name: string;
  grade_levels?: { name: string } | null;
}

export interface HouseOption {
  id: string;
  name: string;
  color?: string | null;
}

export interface AcademicYearOption {
  id: string;
  name: string;
  is_current?: boolean;
}

export interface TermOption {
  id: string;
  name: string;
  is_current?: boolean;
}
