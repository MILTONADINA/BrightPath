/**
 * Types and constants for SubjectFormDialog.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

export const SUBJECT_CATEGORIES = [
    { value: "core", label: "Core Subject" },
    { value: "elective", label: "Elective" },
    { value: "co-curricular", label: "Co-curricular" },
] as const;

export type SubjectCategory = 'core' | 'elective' | 'co-curricular';

export interface SubjectFormData {
    subject_code: string;
    name: string;
    description: string;
    category: SubjectCategory;
}
